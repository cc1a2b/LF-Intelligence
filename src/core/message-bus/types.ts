export type AgentId = string;
export type MessageId = string;

export type Message =
  | { type: 'query'; id: MessageId; from: AgentId; to: AgentId; content: string; replyTo?: MessageId; timestamp: Date }
  | { type: 'response'; id: MessageId; from: AgentId; to: AgentId; inReplyTo: MessageId; content: string; timestamp: Date }
  | { type: 'event'; id: MessageId; from: AgentId; topic: string; payload: any; timestamp: Date }
  | { type: 'broadcast'; id: MessageId; from: AgentId; content: string; timestamp: Date };

export interface MessageSubscription {
  id: string;
  agentId: AgentId;
  topics?: string[];
  callback: (message: Message) => void | Promise<void>;
}

export interface MessageFilter {
  from?: AgentId;
  to?: AgentId;
  type?: Message['type'];
  topic?: string;
}

