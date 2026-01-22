import {
  DataConnector,
  Connection,
  Document,
  Query,
  ChangeEvent,
  Subscription,
  ConnectorConfig,
} from './types';
import { invoke } from '@tauri-apps/api/tauri';
import chokidar from 'chokidar';

/**
 * Filesystem connector with file watching and recursive directory traversal
 */
export class FilesystemConnector implements DataConnector {
  id = 'filesystem';
  type = 'filesystem';
  private watchers: Map<string, chokidar.FSWatcher> = new Map();

  /**
   * Connect to a filesystem path
   */
  async connect(config: ConnectorConfig): Promise<Connection> {
    const path = config.path || config.root || '.';

    // Validate path exists via Tauri
    try {
      const exists = await invoke<boolean>('path_exists', { path });
      if (!exists) {
        throw new Error(`Path does not exist: ${path}`);
      }
    } catch (error) {
      console.warn('Path validation failed, assuming path exists:', error);
    }

    return {
      id: `fs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: this.type,
      config: {
        ...config,
        path,
      },
      connected: true,
      connectedAt: new Date(),
      metadata: {
        path,
        recursive: config.recursive ?? true,
        filePattern: config.filePattern ?? '*',
      },
    };
  }

  /**
   * Disconnect and clean up watchers
   */
  async disconnect(connection: Connection): Promise<void> {
    const watcher = this.watchers.get(connection.id);
    if (watcher) {
      await watcher.close();
      this.watchers.delete(connection.id);
    }
  }

  /**
   * Read files from filesystem
   */
  async *read(connection: Connection, query: Query): AsyncIterable<Document> {
    const path = connection.config.path || connection.config.root || '.';
    const recursive = connection.config.recursive ?? true;
    const filePattern = query.pattern || connection.config.filePattern || '*';
    const maxFiles = query.limit || 1000;

    try {
      // Get list of files from Tauri backend
      const files = await invoke<string[]>('list_files', {
        path,
        recursive,
        pattern: filePattern,
        maxFiles,
      });

      // Process each file
      for (const filePath of files) {
        try {
          const content = await this.readFile(filePath);
          const metadata = await this.getFileMetadata(filePath);

          const document: Document = {
            id: filePath,
            content,
            metadata: {
              ...metadata,
              path: filePath,
              connector: 'filesystem',
            },
            timestamp: new Date(),
          };

          yield document;
        } catch (error) {
          console.error(`Failed to read file ${filePath}:`, error);
          // Continue with next file
        }
      }
    } catch (error) {
      console.error('Failed to read filesystem:', error);
      throw new Error(`Filesystem read failed: ${error}`);
    }
  }

  /**
   * Watch filesystem for changes
   */
  async watch(
    connection: Connection,
    callback: (event: ChangeEvent) => void
  ): Promise<Subscription> {
    const path = connection.config.path || '.';
    const recursive = connection.config.recursive ?? true;
    const filePattern = connection.config.filePattern || '*';

    // Create chokidar watcher
    const watcher = chokidar.watch(path, {
      ignored: connection.config.ignored || /(^|[\/\\])\../, // ignore dotfiles
      persistent: true,
      ignoreInitial: true,
      depth: recursive ? undefined : 1,
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100,
      },
    });

    // Set up event handlers
    watcher.on('add', async (filePath) => {
      if (this.matchesPattern(filePath, filePattern)) {
        try {
          const content = await this.readFile(filePath);
          const metadata = await this.getFileMetadata(filePath);

          callback({
            type: 'created',
            documentId: filePath,
            document: {
              id: filePath,
              content,
              metadata: {
                ...metadata,
                path: filePath,
              },
              timestamp: new Date(),
            },
            timestamp: new Date(),
          });
        } catch (error) {
          console.error(`Failed to read new file ${filePath}:`, error);
        }
      }
    });

    watcher.on('change', async (filePath) => {
      if (this.matchesPattern(filePath, filePattern)) {
        try {
          const content = await this.readFile(filePath);
          const metadata = await this.getFileMetadata(filePath);

          callback({
            type: 'updated',
            documentId: filePath,
            document: {
              id: filePath,
              content,
              metadata: {
                ...metadata,
                path: filePath,
              },
              timestamp: new Date(),
            },
            timestamp: new Date(),
          });
        } catch (error) {
          console.error(`Failed to read changed file ${filePath}:`, error);
        }
      }
    });

    watcher.on('unlink', (filePath) => {
      if (this.matchesPattern(filePath, filePattern)) {
        callback({
          type: 'deleted',
          documentId: filePath,
          timestamp: new Date(),
        });
      }
    });

    watcher.on('error', (error) => {
      console.error('Watcher error:', error);
    });

    // Store watcher for cleanup
    this.watchers.set(connection.id, watcher);

    return {
      id: `watch_${connection.id}`,
      unsubscribe: async () => {
        await watcher.close();
        this.watchers.delete(connection.id);
      },
    };
  }

  /**
   * Write document to filesystem
   */
  async write(_connection: Connection, document: Document): Promise<void> {
    const filePath = document.metadata.path || document.id;

    try {
      await invoke('write_file', {
        path: filePath,
        content: document.content,
      });
    } catch (error) {
      throw new Error(`Failed to write file ${filePath}: ${error}`);
    }
  }

  /**
   * Delete document from filesystem
   */
  async delete(_connection: Connection, documentId: string): Promise<void> {
    try {
      await invoke('delete_file', { path: documentId });
    } catch (error) {
      throw new Error(`Failed to delete file ${documentId}: ${error}`);
    }
  }

  // Private helper methods

  private async readFile(filePath: string): Promise<string> {
    try {
      return await invoke<string>('read_file', { path: filePath });
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error}`);
    }
  }

  private async getFileMetadata(filePath: string): Promise<Record<string, any>> {
    try {
      const metadata = await invoke<Record<string, any>>('get_file_metadata', {
        path: filePath,
      });
      return metadata;
    } catch (error) {
      // Return basic metadata if Tauri command fails
      const pathParts = filePath.split(/[/\\]/);
      const fileName = pathParts[pathParts.length - 1];
      const extension = fileName.includes('.') ? fileName.split('.').pop() : '';

      return {
        fileName,
        extension,
        path: filePath,
      };
    }
  }

  private matchesPattern(filePath: string, pattern: string): boolean {
    if (pattern === '*') return true;

    // Simple glob matching
    const regex = new RegExp(
      '^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'
    );
    return regex.test(filePath);
  }
}

// Export singleton instance
export const filesystemConnector = new FilesystemConnector();
