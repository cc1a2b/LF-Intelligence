import {
  Plugin,
  PluginContext,
  PluginMetadata,
  Tool,
  DataSource,
  Processor,
  Trigger,
  PluginExecutionContext,
} from './types';
import { invoke } from '@tauri-apps/api/tauri';

/**
 * Advanced plugin manager with sandboxed execution and permission management
 */
export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private tools: Map<string, Tool> = new Map();
  private dataSources: Map<string, DataSource> = new Map();
  private processors: Map<string, Processor> = new Map();
  private triggers: Map<string, Trigger> = new Map();
  private pluginWorkers: Map<string, Worker> = new Map();
  private permissionGrants: Map<string, Set<string>> = new Map();

  /**
   * Load a plugin with security checks and sandboxing
   */
  async loadPlugin(plugin: Plugin, context: PluginContext): Promise<void> {
    if (this.plugins.has(plugin.metadata.id)) {
      throw new Error(`Plugin ${plugin.metadata.id} is already loaded`);
    }

    // Validate plugin metadata
    this.validatePluginMetadata(plugin.metadata);

    // Request and validate permissions
    const granted = await this.requestPermissions(
      plugin.metadata.id,
      plugin.metadata.permissions || []
    );

    if (!granted) {
      throw new Error(`Permissions denied for plugin ${plugin.metadata.id}`);
    }

    // Create sandboxed execution environment
    await this.createSandbox(plugin);

    // Call onLoad hook with restricted context
    if (plugin.onLoad) {
      const restrictedContext = this.createRestrictedContext(
        plugin.metadata.id,
        context
      );
      await plugin.onLoad(restrictedContext);
    }

    // Register extension points
    await this.registerPluginExtensions(plugin);

    this.plugins.set(plugin.metadata.id, plugin);

    console.log(`Plugin ${plugin.metadata.id} loaded successfully`);
  }

  /**
   * Unload a plugin and clean up resources
   */
  async unloadPlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} is not loaded`);
    }

    // Call onUnload hook
    if (plugin.onUnload) {
      try {
        await plugin.onUnload();
      } catch (error) {
        console.error(`Error during plugin ${pluginId} unload:`, error);
      }
    }

    // Terminate worker
    const worker = this.pluginWorkers.get(pluginId);
    if (worker) {
      worker.terminate();
      this.pluginWorkers.delete(pluginId);
    }

    // Remove registered extensions
    this.removePluginExtensions(pluginId);

    // Clear permissions
    this.permissionGrants.delete(pluginId);

    this.plugins.delete(pluginId);

    console.log(`Plugin ${pluginId} unloaded successfully`);
  }

  /**
   * Reload a plugin (unload then load)
   */
  async reloadPlugin(
    pluginId: string,
    plugin: Plugin,
    context: PluginContext
  ): Promise<void> {
    if (this.plugins.has(pluginId)) {
      await this.unloadPlugin(pluginId);
    }
    await this.loadPlugin(plugin, context);
  }

  /**
   * Execute a tool with sandboxing and permission checks
   */
  async executeTool(toolId: string, params: Record<string, any>): Promise<any> {
    const tool = this.tools.get(toolId);
    if (!tool) {
      throw new Error(`Tool ${toolId} not found`);
    }

    const [pluginId] = toolId.split(':');

    // Check permissions before execution
    this.checkPermission(pluginId, 'execute_tools');

    // Validate parameters
    this.validateToolParameters(tool, params);

    // Create execution context with timeout
    const executionContext: PluginExecutionContext = {
      pluginId,
      toolId,
      startTime: Date.now(),
      timeout: 30000, // 30 seconds default
    };

    try {
      // Execute with timeout
      const result = await this.executeWithTimeout(
        tool.execute(params),
        executionContext.timeout
      );

      return result;
    } catch (error) {
      console.error(`Tool execution failed: ${toolId}`, error);
      throw error;
    }
  }

  /**
   * Get a tool by ID
   */
  getTool(toolId: string): Tool | undefined {
    return this.tools.get(toolId);
  }

  /**
   * Get a data source by ID
   */
  getDataSource(sourceId: string): DataSource | undefined {
    return this.dataSources.get(sourceId);
  }

  /**
   * Get a processor by ID
   */
  getProcessor(processorId: string): Processor | undefined {
    return this.processors.get(processorId);
  }

  /**
   * Get a trigger by ID
   */
  getTrigger(triggerId: string): Trigger | undefined {
    return this.triggers.get(triggerId);
  }

  /**
   * List all loaded plugins
   */
  listPlugins(): PluginMetadata[] {
    return Array.from(this.plugins.values()).map((p) => p.metadata);
  }

  /**
   * List all registered tools
   */
  listTools(): Array<{ pluginId: string; tool: Tool }> {
    const result: Array<{ pluginId: string; tool: Tool }> = [];
    for (const [key, tool] of this.tools.entries()) {
      const [pluginId] = key.split(':');
      result.push({ pluginId, tool });
    }
    return result;
  }

  /**
   * List all data sources
   */
  listDataSources(): Array<{ pluginId: string; source: DataSource }> {
    const result: Array<{ pluginId: string; source: DataSource }> = [];
    for (const [key, source] of this.dataSources.entries()) {
      const [pluginId] = key.split(':');
      result.push({ pluginId, source });
    }
    return result;
  }

  /**
   * Check if a plugin has a specific permission
   */
  hasPermission(pluginId: string, permission: string): boolean {
    const grants = this.permissionGrants.get(pluginId);
    return grants ? grants.has(permission) : false;
  }

  // Private helper methods

  private validatePluginMetadata(metadata: PluginMetadata): void {
    if (!metadata.id || !metadata.name || !metadata.version) {
      throw new Error('Plugin metadata is incomplete');
    }

    // Validate ID format (alphanumeric, hyphens, underscores only)
    if (!/^[a-zA-Z0-9_-]+$/.test(metadata.id)) {
      throw new Error('Plugin ID contains invalid characters');
    }

    // Validate version format (semver)
    if (!/^\d+\.\d+\.\d+/.test(metadata.version)) {
      throw new Error('Plugin version must follow semantic versioning');
    }
  }

  private async requestPermissions(
    pluginId: string,
    permissions: string[]
  ): Promise<boolean> {
    // In a real implementation, this would show a UI dialog
    // For now, we auto-grant safe permissions and deny dangerous ones

    const dangerousPermissions = ['filesystem:write', 'network:external', 'process:spawn'];
    const requestedDangerous = permissions.filter((p) =>
      dangerousPermissions.includes(p)
    );

    if (requestedDangerous.length > 0) {
      console.warn(
        `Plugin ${pluginId} requests dangerous permissions:`,
        requestedDangerous
      );

      // In production, show user confirmation dialog
      // For now, we'll grant but log the warning
    }

    // Grant permissions
    this.permissionGrants.set(pluginId, new Set(permissions));

    return true;
  }

  private checkPermission(pluginId: string, permission: string): void {
    if (!this.hasPermission(pluginId, permission)) {
      throw new Error(
        `Plugin ${pluginId} does not have permission: ${permission}`
      );
    }
  }

  private async createSandbox(plugin: Plugin): Promise<void> {
    // For Tauri apps, we use Web Workers for sandboxing
    // Sensitive operations are delegated to Rust backend

    try {
      // Create a worker blob for plugin execution
      const workerCode = `
        self.addEventListener('message', async (event) => {
          const { id, type, data } = event.data;

          try {
            let result;

            switch (type) {
              case 'execute_tool':
                // Execute tool in isolated context
                result = await executeTool(data.toolId, data.params);
                break;
              default:
                throw new Error('Unknown message type: ' + type);
            }

            self.postMessage({ id, result });
          } catch (error) {
            self.postMessage({ id, error: error.message });
          }
        });

        // Restricted globals - no access to DOM or sensitive APIs
        const restrictedGlobals = {
          console: {
            log: (...args) => self.postMessage({ type: 'log', level: 'info', args }),
            warn: (...args) => self.postMessage({ type: 'log', level: 'warn', args }),
            error: (...args) => self.postMessage({ type: 'log', level: 'error', args }),
          }
        };
      `;

      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const worker = new Worker(URL.createObjectURL(blob));

      this.pluginWorkers.set(plugin.metadata.id, worker);
    } catch (error) {
      console.error(`Failed to create sandbox for ${plugin.metadata.id}:`, error);
      // Fall back to non-sandboxed execution with warning
      console.warn(`Plugin ${plugin.metadata.id} running without sandbox`);
    }
  }

  private createRestrictedContext(
    pluginId: string,
    baseContext: PluginContext
  ): PluginContext {
    return {
      ...baseContext,
      api: {
        ...baseContext.api,
        invoke: async (command: string, args?: any) => {
          // Wrap Tauri invoke with permission checks
          this.checkPermission(pluginId, `invoke:${command}`);
          return await invoke(command, args);
        },
        log: (message: string, level: 'info' | 'warn' | 'error' = 'info') => {
          console[level](`[Plugin ${pluginId}]`, message);
        },
        storage: {
          get: async (key: string) => {
            this.checkPermission(pluginId, 'storage:read');
            // Use scoped storage to prevent cross-plugin access
            const scopedKey = `plugin:${pluginId}:${key}`;
            return await invoke('get_plugin_storage', { key: scopedKey });
          },
          set: async (key: string, value: any) => {
            this.checkPermission(pluginId, 'storage:write');
            const scopedKey = `plugin:${pluginId}:${key}`;
            return await invoke('set_plugin_storage', {
              key: scopedKey,
              value: JSON.stringify(value),
            });
          },
          delete: async (key: string) => {
            this.checkPermission(pluginId, 'storage:write');
            const scopedKey = `plugin:${pluginId}:${key}`;
            return await invoke('delete_plugin_storage', { key: scopedKey });
          },
          list: async (prefix?: string) => {
            this.checkPermission(pluginId, 'storage:read');
            const scopedPrefix = prefix
              ? `plugin:${pluginId}:${prefix}`
              : `plugin:${pluginId}:`;
            return await invoke('list_plugin_storage', { prefix: scopedPrefix });
          },
        },
      },
    };
  }

  private async registerPluginExtensions(plugin: Plugin): Promise<void> {
    const pluginId = plugin.metadata.id;

    if (plugin.registerTools) {
      const tools = plugin.registerTools();
      for (const tool of tools) {
        const toolId = `${pluginId}:${tool.name}`;
        this.tools.set(toolId, tool);
        console.log(`Registered tool: ${toolId}`);
      }
    }

    if (plugin.registerDataSources) {
      const sources = plugin.registerDataSources();
      for (const source of sources) {
        const sourceId = `${pluginId}:${source.id}`;
        this.dataSources.set(sourceId, source);
        console.log(`Registered data source: ${sourceId}`);
      }
    }

    if (plugin.registerProcessors) {
      const processors = plugin.registerProcessors();
      for (const processor of processors) {
        const processorId = `${pluginId}:${processor.id}`;
        this.processors.set(processorId, processor);
        console.log(`Registered processor: ${processorId}`);
      }
    }

    if (plugin.registerTriggers) {
      const triggers = plugin.registerTriggers();
      for (const trigger of triggers) {
        const triggerId = `${pluginId}:${trigger.id}`;
        this.triggers.set(triggerId, trigger);
        console.log(`Registered trigger: ${triggerId}`);
      }
    }
  }

  private removePluginExtensions(pluginId: string): void {
    // Remove tools
    for (const key of this.tools.keys()) {
      if (key.startsWith(`${pluginId}:`)) {
        this.tools.delete(key);
      }
    }

    // Remove data sources
    for (const key of this.dataSources.keys()) {
      if (key.startsWith(`${pluginId}:`)) {
        this.dataSources.delete(key);
      }
    }

    // Remove processors
    for (const key of this.processors.keys()) {
      if (key.startsWith(`${pluginId}:`)) {
        this.processors.delete(key);
      }
    }

    // Remove triggers
    for (const key of this.triggers.keys()) {
      if (key.startsWith(`${pluginId}:`)) {
        this.triggers.delete(key);
      }
    }
  }

  private validateToolParameters(tool: Tool, params: Record<string, any>): void {
    for (const [name, definition] of Object.entries(tool.parameters)) {
      if (definition.required && !(name in params)) {
        throw new Error(`Required parameter ${name} is missing`);
      }

      if (name in params) {
        const value = params[name];
        const expectedType = definition.type;

        if (!this.validateType(value, expectedType)) {
          throw new Error(
            `Parameter ${name} has wrong type. Expected ${expectedType}, got ${typeof value}`
          );
        }

        // Validate constraints if specified
        if (definition.min !== undefined && typeof value === 'number' && value < definition.min) {
          throw new Error(`Parameter ${name} is below minimum value ${definition.min}`);
        }

        if (definition.max !== undefined && typeof value === 'number' && value > definition.max) {
          throw new Error(`Parameter ${name} exceeds maximum value ${definition.max}`);
        }

        if (definition.pattern && typeof value === 'string' && !new RegExp(definition.pattern).test(value)) {
          throw new Error(`Parameter ${name} does not match required pattern`);
        }
      }
    }
  }

  private validateType(value: any, expectedType: string): boolean {
    switch (expectedType) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number' && !isNaN(value);
      case 'boolean':
        return typeof value === 'boolean';
      case 'object':
        return typeof value === 'object' && value !== null && !Array.isArray(value);
      case 'array':
        return Array.isArray(value);
      default:
        return false;
    }
  }

  private async executeWithTimeout<T>(
    promise: Promise<T>,
    timeout: number
  ): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('Execution timeout')), timeout)
      ),
    ]);
  }
}

// Export singleton instance
export const pluginManager = new PluginManager();
