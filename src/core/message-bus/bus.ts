import { Message, MessageSubscription, MessageFilter, AgentId, MessageId } from './types';

export class MessageBus {
  private subscriptions: Map<string, MessageSubscription> = new Map();
  private messageQueue: Message[] = [];
  private deadLetterQueue: Message[] = [];
  private messageHistory: Map<MessageId, Message> = new Map();

  subscribe(subscription: MessageSubscription): string {
    const id = this.generateId();
    this.subscriptions.set(id, subscription);
    return id;
  }

  unsubscribe(subscriptionId: string): void {
    this.subscriptions.delete(subscriptionId);
  }

  async publish(message: Message): Promise<void> {
    // Store in history
    this.messageHistory.set(message.id, message);

    // Add to queue
    this.messageQueue.push(message);

    // Process message
    await this.processMessage(message);
  }

  private async processMessage(message: Message): Promise<void> {
    const matchingSubscriptions = this.findMatchingSubscriptions(message);

    if (matchingSubscriptions.length === 0) {
      // No subscribers, move to dead letter queue if it's a query/response
      if (message.type === 'query' || message.type === 'response') {
        this.deadLetterQueue.push(message);
      }
      return;
    }

    // Deliver to all matching subscriptions
    const deliveryPromises = matchingSubscriptions.map(async (sub) => {
      try {
        await sub.callback(message);
      } catch (error) {
        console.error(`Error delivering message to subscription ${sub.id}:`, error);
        // Move to dead letter queue on failure
        this.deadLetterQueue.push(message);
      }
    });

    await Promise.all(deliveryPromises);
  }

  private findMatchingSubscriptions(message: Message): MessageSubscription[] {
    const matches: MessageSubscription[] = [];

    for (const subscription of this.subscriptions.values()) {
      // Check if subscription matches
      if (message.type === 'broadcast') {
        // Broadcasts go to everyone
        matches.push(subscription);
      } else if (message.type === 'query' && message.to === subscription.agentId) {
        // Direct queries to this agent
        matches.push(subscription);
      } else if (message.type === 'response' && message.to === subscription.agentId) {
        // Direct responses to this agent
        matches.push(subscription);
      } else if (message.type === 'event' && subscription.topics) {
        // Events match if topic is subscribed
        if (subscription.topics.includes(message.topic) || subscription.topics.includes('*')) {
          matches.push(subscription);
        }
      }
    }

    return matches;
  }

  async query(from: AgentId, to: AgentId, content: string): Promise<Message> {
    const queryMessage: Message = {
      type: 'query',
      id: this.generateId(),
      from,
      to,
      content,
      timestamp: new Date(),
    };

    await this.publish(queryMessage);

    // Wait for response (with timeout)
    return this.waitForResponse(queryMessage.id, 30000);
  }

  async respond(to: Message, content: string): Promise<void> {
    if (to.type !== 'query') {
      throw new Error('Can only respond to query messages');
    }

    const responseMessage: Message = {
      type: 'response',
      id: this.generateId(),
      from: to.to, // Response from the agent that received the query
      to: to.from,  // Response to the agent that sent the query
      inReplyTo: to.id,
      content,
      timestamp: new Date(),
    };

    await this.publish(responseMessage);
  }

  async broadcast(from: AgentId, content: string): Promise<void> {
    const message: Message = {
      type: 'broadcast',
      id: this.generateId(),
      from,
      content,
      timestamp: new Date(),
    };

    await this.publish(message);
  }

  async emitEvent(from: AgentId, topic: string, payload: any): Promise<void> {
    const message: Message = {
      type: 'event',
      id: this.generateId(),
      from,
      topic,
      payload,
      timestamp: new Date(),
    };

    await this.publish(message);
  }

  private async waitForResponse(queryId: MessageId, timeoutMs: number): Promise<Message> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Timeout waiting for response to query ${queryId}`));
      }, timeoutMs);

      const checkInterval = setInterval(() => {
        // Check message history for response
        for (const message of this.messageHistory.values()) {
          if (message.type === 'response' && message.inReplyTo === queryId) {
            clearTimeout(timeout);
            clearInterval(checkInterval);
            resolve(message);
            return;
          }
        }
      }, 100);
    });
  }

  getMessage(id: MessageId): Message | undefined {
    return this.messageHistory.get(id);
  }

  searchMessages(filter: MessageFilter, limit: number = 100): Message[] {
    const results: Message[] = [];

    for (const message of this.messageHistory.values()) {
      if (this.matchesFilter(message, filter)) {
        results.push(message);
        if (results.length >= limit) {
          break;
        }
      }
    }

    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  private matchesFilter(message: Message, filter: MessageFilter): boolean {
    if (filter.from && message.from !== filter.from) return false;
    if (filter.to && 'to' in message && message.to !== filter.to) return false;
    if (filter.type && message.type !== filter.type) return false;
    if (filter.topic && message.type === 'event' && message.topic !== filter.topic) return false;

    return true;
  }

  getDeadLetterQueue(): Message[] {
    return [...this.deadLetterQueue];
  }

  private generateId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

