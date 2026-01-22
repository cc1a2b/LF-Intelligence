/**
 * Workflow node types representing different execution patterns
 */
export type WorkflowNode =
  | {
      type: 'agent';
      id: string;
      agentId: string;
      input: string | string[];
      context?: Record<string, any>;
      outputVariable?: string;
    }
  | {
      type: 'condition';
      id: string;
      predicate: string;
      truePath: WorkflowNode;
      falsePath?: WorkflowNode;
    }
  | {
      type: 'parallel';
      id: string;
      nodes: WorkflowNode[];
    }
  | {
      type: 'sequential';
      id: string;
      nodes: WorkflowNode[];
    }
  | {
      type: 'loop';
      id: string;
      condition: string;
      body: WorkflowNode;
      maxIterations?: number;
    }
  | {
      type: 'transform';
      id: string;
      transformCode: string;
      inputs: string[];
      outputVariable?: string;
    }
  | {
      type: 'tool';
      id: string;
      toolId: string;
      parameters?: Record<string, any>;
      outputVariable?: string;
    };

/**
 * Trigger configuration for workflow execution
 */
export interface TriggerConfig {
  type: 'manual' | 'schedule' | 'event' | 'webhook';
  config: Record<string, any>;
}

/**
 * Error handling configuration
 */
export interface ErrorHandler {
  onError: 'continue' | 'fail' | 'retry';
  maxRetries?: number;
  retryDelay?: number;
  fallbackNode?: WorkflowNode;
}

/**
 * Complete workflow definition
 */
export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  triggers: TriggerConfig[];
  entrypoint: WorkflowNode;
  variables: Record<string, any>;
  errorHandling: ErrorHandler;
}

/**
 * Variable definition with type and validation
 */
export interface VariableDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  default?: any;
  required?: boolean;
  description?: string;
}

/**
 * Node execution tracking
 */
export interface NodeExecution {
  nodeId: string;
  nodeType: string;
  status: 'running' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  result?: any;
  error?: string;
}

/**
 * Workflow execution state
 */
export interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt?: Date;
  completedAt?: Date;
  currentStep?: string;
  variables: Record<string, any>;
  results: Record<string, any>;
  error?: string;
  retryCount?: number;
  nodeExecutions: NodeExecution[];
}

/**
 * Workflow edge for graph representation
 */
export interface WorkflowEdge {
  from: string;
  to: string;
  condition?: string;
  label?: string;
}

/**
 * Workflow execution hooks for custom behavior
 */
export interface WorkflowExecutionHooks {
  onBeforeExecution?: (execution: WorkflowExecution) => Promise<void> | void;
  onExecutionComplete?: (execution: WorkflowExecution) => Promise<void> | void;
  onExecutionError?: (execution: WorkflowExecution, error: Error) => Promise<void> | void;
  onExecutionCancelled?: (execution: WorkflowExecution) => Promise<void> | void;
  onBeforeNodeExecution?: (node: WorkflowNode, execution: WorkflowExecution) => Promise<void> | void;
  onAfterNodeExecution?: (node: WorkflowNode, execution: WorkflowExecution, result: any) => Promise<void> | void;
}

/**
 * Workflow statistics and metrics
 */
export interface WorkflowStats {
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  averageExecutionTime: number;
  lastExecutionTime?: Date;
}
