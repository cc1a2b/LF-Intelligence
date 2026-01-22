import { Parser } from 'expr-eval';
import { invoke } from '@tauri-apps/api/tauri';
import {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowExecution,
  NodeExecution,
  ErrorHandler,
  WorkflowExecutionHooks,
} from './types';

/**
 * Advanced workflow execution engine with DAG-based node execution,
 * retry logic, fallback handling, and secure expression evaluation.
 */
export class WorkflowEngine {
  private executions: Map<string, WorkflowExecution> = new Map();
  private parser: Parser;
  private hooks: WorkflowExecutionHooks = {};

  constructor(hooks?: WorkflowExecutionHooks) {
    this.parser = new Parser();
    this.hooks = hooks || {};
  }

  /**
   * Execute a workflow with initial variables
   */
  async execute(
    workflow: WorkflowDefinition,
    initialVariables: Record<string, any> = {}
  ): Promise<WorkflowExecution> {
    const execution: WorkflowExecution = {
      id: this.generateId(),
      workflowId: workflow.id,
      status: 'pending',
      variables: { ...workflow.variables, ...initialVariables },
      results: {},
      nodeExecutions: [],
    };

    this.executions.set(execution.id, execution);

    // Hook: before execution
    await this.hooks.onBeforeExecution?.(execution);

    try {
      execution.status = 'running';
      execution.startedAt = new Date();

      const result = await this.executeNode(
        workflow.entrypoint,
        execution,
        workflow.errorHandling
      );

      execution.status = 'completed';
      execution.completedAt = new Date();
      execution.results['final'] = result;

      // Hook: after successful execution
      await this.hooks.onExecutionComplete?.(execution);
    } catch (error) {
      execution.status = 'failed';
      execution.error = error instanceof Error ? error.message : String(error);
      execution.completedAt = new Date();

      // Implement retry logic
      if (workflow.errorHandling.onError === 'retry') {
        const maxRetries = workflow.errorHandling.maxRetries || 3;
        const retryDelay = workflow.errorHandling.retryDelay || 1000;

        execution.retryCount = (execution.retryCount || 0) + 1;

        if (execution.retryCount < maxRetries) {
          // Exponential backoff
          const delay = retryDelay * Math.pow(2, execution.retryCount - 1);

          console.log(`Retrying workflow ${workflow.id} in ${delay}ms (attempt ${execution.retryCount}/${maxRetries})`);

          await new Promise(resolve => setTimeout(resolve, delay));

          // Reset execution state for retry
          execution.status = 'pending';
          execution.error = undefined;
          execution.nodeExecutions = [];

          return this.execute(workflow, initialVariables);
        }
      }

      // Hook: on error
      await this.hooks.onExecutionError?.(execution, error as Error);
    }

    return execution;
  }

  /**
   * Execute a single workflow node
   */
  private async executeNode(
    node: WorkflowNode,
    execution: WorkflowExecution,
    errorHandler: ErrorHandler
  ): Promise<any> {
    execution.currentStep = node.id;

    const nodeExecution: NodeExecution = {
      nodeId: node.id,
      nodeType: node.type,
      startedAt: new Date(),
      status: 'running',
    };

    execution.nodeExecutions.push(nodeExecution);

    // Hook: before node execution
    await this.hooks.onBeforeNodeExecution?.(node, execution);

    try {
      let result: any;

      switch (node.type) {
        case 'agent':
          result = await this.executeAgentNode(node, execution);
          break;
        case 'condition':
          result = await this.executeConditionNode(node, execution, errorHandler);
          break;
        case 'parallel':
          result = await this.executeParallelNode(node, execution, errorHandler);
          break;
        case 'sequential':
          result = await this.executeSequentialNode(node, execution, errorHandler);
          break;
        case 'loop':
          result = await this.executeLoopNode(node, execution, errorHandler);
          break;
        case 'transform':
          result = await this.executeTransformNode(node, execution);
          break;
        case 'tool':
          result = await this.executeToolNode(node, execution);
          break;
        default:
          throw new Error(`Unknown node type: ${(node as any).type}`);
      }

      nodeExecution.status = 'completed';
      nodeExecution.completedAt = new Date();
      nodeExecution.result = result;

      // Hook: after node execution
      await this.hooks.onAfterNodeExecution?.(node, execution, result);

      return result;
    } catch (error) {
      nodeExecution.status = 'failed';
      nodeExecution.completedAt = new Date();
      nodeExecution.error = error instanceof Error ? error.message : String(error);

      // Execute fallback node if specified
      if (errorHandler.onError === 'continue' && errorHandler.fallbackNode) {
        console.log(`Executing fallback node for ${node.id}`);
        return await this.executeNode(errorHandler.fallbackNode, execution, errorHandler);
      }

      throw error;
    }
  }

  /**
   * Execute an agent node - calls agent via Tauri IPC
   */
  private async executeAgentNode(
    node: Extract<WorkflowNode, { type: 'agent' }>,
    execution: WorkflowExecution
  ): Promise<any> {
    const input = this.resolveVariable(node.input, execution.variables);

    try {
      // Call agent through Tauri IPC
      const result = await invoke('query_agent', {
        agentId: node.agentId,
        query: input,
        context: node.context || {},
      });

      // Store result in execution variables
      if (node.outputVariable) {
        execution.variables[node.outputVariable] = result;
      }

      return result;
    } catch (error) {
      throw new Error(`Agent execution failed: ${error}`);
    }
  }

  /**
   * Execute a condition node - evaluates predicate and follows appropriate path
   */
  private async executeConditionNode(
    node: Extract<WorkflowNode, { type: 'condition' }>,
    execution: WorkflowExecution,
    errorHandler: ErrorHandler
  ): Promise<any> {
    const predicate = this.evaluateExpression(node.predicate, execution.variables);
    const nextNode = predicate ? node.truePath : node.falsePath;

    if (!nextNode) {
      return null;
    }

    return await this.executeNode(nextNode, execution, errorHandler);
  }

  /**
   * Execute parallel nodes concurrently
   */
  private async executeParallelNode(
    node: Extract<WorkflowNode, { type: 'parallel' }>,
    execution: WorkflowExecution,
    errorHandler: ErrorHandler
  ): Promise<any[]> {
    // Execute all nodes in parallel
    const promises = node.nodes.map((n) =>
      this.executeNode(n, execution, errorHandler).catch((error) => {
        // Collect errors but don't fail immediately
        return { __error: error.message };
      })
    );

    const results = await Promise.all(promises);

    // Check if any node failed and error handling is 'fail'
    const failures = results.filter(r => r && r.__error);
    if (failures.length > 0 && errorHandler.onError === 'fail') {
      throw new Error(`Parallel execution failed: ${failures.map(f => f.__error).join(', ')}`);
    }

    return results;
  }

  /**
   * Execute sequential nodes one after another
   */
  private async executeSequentialNode(
    node: Extract<WorkflowNode, { type: 'sequential' }>,
    execution: WorkflowExecution,
    errorHandler: ErrorHandler
  ): Promise<any[]> {
    const results: any[] = [];

    for (const n of node.nodes) {
      const result = await this.executeNode(n, execution, errorHandler);
      results.push(result);

      // Make previous results available to next nodes
      execution.variables['__previousResult'] = result;
      execution.variables['__allResults'] = results;
    }

    return results;
  }

  /**
   * Execute loop node with condition checking
   */
  private async executeLoopNode(
    node: Extract<WorkflowNode, { type: 'loop' }>,
    execution: WorkflowExecution,
    errorHandler: ErrorHandler
  ): Promise<any[]> {
    const results: any[] = [];
    const maxIterations = node.maxIterations || 1000; // Safety limit
    let iterations = 0;

    while (iterations < maxIterations) {
      // Evaluate loop condition
      const shouldContinue = this.evaluateExpression(node.condition, execution.variables);

      if (!shouldContinue) {
        break;
      }

      // Update iteration variable
      execution.variables['__iteration'] = iterations;

      const result = await this.executeNode(node.body, execution, errorHandler);
      results.push(result);

      // Make loop results available
      execution.variables['__loopResults'] = results;
      execution.variables['__previousLoopResult'] = result;

      iterations++;
    }

    if (iterations >= maxIterations) {
      console.warn(`Loop terminated after reaching max iterations: ${maxIterations}`);
    }

    return results;
  }

  /**
   * Execute transform node - applies transformation function to inputs
   */
  private async executeTransformNode(
    node: Extract<WorkflowNode, { type: 'transform' }>,
    execution: WorkflowExecution
  ): Promise<any> {
    const inputs = node.inputs.map((input) =>
      this.resolveVariable(input, execution.variables)
    );

    try {
      // Execute transformation function safely
      const transformFn = new Function('inputs', 'variables', `
        'use strict';
        ${node.transformCode}
      `);

      const result = transformFn(inputs, execution.variables);

      // Store result in output variable
      if (node.outputVariable) {
        execution.variables[node.outputVariable] = result;
      }

      return result;
    } catch (error) {
      throw new Error(`Transform execution failed: ${error}`);
    }
  }

  /**
   * Execute tool node via plugin system
   */
  private async executeToolNode(
    node: Extract<WorkflowNode, { type: 'tool' }>,
    execution: WorkflowExecution
  ): Promise<any> {
    const parameters = Object.fromEntries(
      Object.entries(node.parameters || {}).map(([key, value]) => [
        key,
        this.resolveVariable(value as string, execution.variables),
      ])
    );

    try {
      // Import plugin manager dynamically to avoid circular dependencies
      const { pluginManager } = await import('../plugin/manager');

      const result = await pluginManager.executeTool(node.toolId, parameters);

      // Store result in output variable
      if (node.outputVariable) {
        execution.variables[node.outputVariable] = result;
      }

      return result;
    } catch (error) {
      throw new Error(`Tool execution failed: ${error}`);
    }
  }

  /**
   * Resolve variable references in strings or arrays
   */
  private resolveVariable(
    variable: string | string[] | Record<string, any>,
    context: Record<string, any>
  ): any {
    if (Array.isArray(variable)) {
      return variable.map((v) => this.resolveVariable(v, context));
    }

    if (typeof variable === 'object' && variable !== null) {
      return Object.fromEntries(
        Object.entries(variable).map(([key, value]) => [
          key,
          this.resolveVariable(value, context),
        ])
      );
    }

    if (typeof variable !== 'string') {
      return variable;
    }

    // Replace ${variable} syntax with actual values
    if (variable.startsWith('${') && variable.endsWith('}')) {
      const path = variable.slice(2, -1);
      return this.getNestedValue(context, path);
    }

    // Replace inline variables in strings
    return variable.replace(/\$\{([^}]+)\}/g, (match, path) => {
      const value = this.getNestedValue(context, path);
      return value !== undefined ? String(value) : match;
    });
  }

  /**
   * Get nested value from object using dot notation
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => {
      if (current === null || current === undefined) {
        return undefined;
      }

      // Handle array access like 'items[0]'
      const arrayMatch = key.match(/^(.+)\[(\d+)\]$/);
      if (arrayMatch) {
        const [, prop, index] = arrayMatch;
        return current[prop]?.[parseInt(index)];
      }

      return current[key];
    }, obj);
  }

  /**
   * Safely evaluate expressions using expr-eval parser
   * SECURITY: No eval() - uses safe mathematical expression parser
   */
  private evaluateExpression(expression: string, context: Record<string, any>): boolean {
    try {
      // Replace variable references with actual values
      let resolvedExpression = expression;

      // Build context for parser
      const parserContext: Record<string, any> = {};

      // Replace ${variable} syntax and build context
      resolvedExpression = expression.replace(/\$\{([^}]+)\}/g, (_match, path) => {
        const value = this.getNestedValue(context, path);

        // Create a safe variable name
        const varName = path.replace(/[^a-zA-Z0-9_]/g, '_');
        parserContext[varName] = value;

        return varName;
      });

      // Parse and evaluate expression safely
      const result = this.parser.evaluate(resolvedExpression, parserContext);

      return Boolean(result);
    } catch (error) {
      console.warn(`Expression evaluation failed: ${expression}`, error);
      return false;
    }
  }

  /**
   * Get execution by ID
   */
  getExecution(id: string): WorkflowExecution | undefined {
    return this.executions.get(id);
  }

  /**
   * List all executions, optionally filtered by workflow ID
   */
  listExecutions(workflowId?: string): WorkflowExecution[] {
    const all = Array.from(this.executions.values());
    return workflowId
      ? all.filter((e) => e.workflowId === workflowId)
      : all;
  }

  /**
   * Cancel a running execution
   */
  async cancelExecution(executionId: string): Promise<boolean> {
    const execution = this.executions.get(executionId);

    if (!execution || execution.status !== 'running') {
      return false;
    }

    execution.status = 'cancelled';
    execution.completedAt = new Date();
    execution.error = 'Execution cancelled by user';

    await this.hooks.onExecutionCancelled?.(execution);

    return true;
  }

  /**
   * Clear completed executions to free memory
   */
  clearCompletedExecutions(): number {
    const completed = Array.from(this.executions.entries()).filter(
      ([, exec]) => exec.status === 'completed' || exec.status === 'failed'
    );

    completed.forEach(([id]) => this.executions.delete(id));

    return completed.length;
  }

  /**
   * Generate unique execution ID
   */
  private generateId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const workflowEngine = new WorkflowEngine();
