import { DataConnector, Connection, ConnectorConfig } from './types';
import { FilesystemConnector } from './filesystem';

export class ConnectorManager {
  private connectors: Map<string, DataConnector> = new Map();
  private connections: Map<string, Connection> = new Map();

  constructor() {
    // Register built-in connectors
    this.registerConnector(new FilesystemConnector());
  }

  registerConnector(connector: DataConnector): void {
    this.connectors.set(connector.id, connector);
  }

  async connect(connectorId: string, config: ConnectorConfig): Promise<Connection> {
    const connector = this.connectors.get(connectorId);
    if (!connector) {
      throw new Error(`Connector ${connectorId} not found`);
    }

    const connection = await connector.connect(config);
    this.connections.set(connection.id, connection);
    return connection;
  }

  async disconnect(connectionId: string): Promise<void> {
    const connection = this.connections.get(connectionId);
    if (!connection) {
      throw new Error(`Connection ${connectionId} not found`);
    }

    const connector = this.connectors.get(connection.type);
    if (connector) {
      await connector.disconnect(connection);
    }

    this.connections.delete(connectionId);
  }

  getConnection(connectionId: string): Connection | undefined {
    return this.connections.get(connectionId);
  }

  listConnectors(): DataConnector[] {
    return Array.from(this.connectors.values());
  }

  listConnections(): Connection[] {
    return Array.from(this.connections.values());
  }
}

