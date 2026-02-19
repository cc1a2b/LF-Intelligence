import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/tauri';
import {
  Send,
  ArrowLeft,
  Trash2,
  Plus,
  MessageSquare,
  Bot,
  User,
  Copy,
  Check,
  ChevronDown,
  Loader2,
  FileText,
  X,
} from 'lucide-react';
import { Agent, AgentResponse } from '../types';
import { useChatStore, ChatMessage, Conversation } from '../stores/chat';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

export default function AgentChat() {
  const { id: agentId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const {
    getConversations,
    getActiveConversation,
    createConversation,
    deleteConversation,
    setActiveConversation,
    addMessage,
    updateMessage,
    activeConversationId,
  } = useChatStore();

  const { data: agent } = useQuery<Agent>({
    queryKey: ['agent', agentId],
    queryFn: async () => {
      const agents: Agent[] = await invoke('list_agents');
      const found = agents.find((a) => a.id === agentId);
      if (!found) throw new Error('Agent not found');
      return found;
    },
    enabled: !!agentId,
  });

  const conversations = agentId ? getConversations(agentId) : [];
  const activeConversation = getActiveConversation();

  useEffect(() => {
    if (agentId && conversations.length === 0) {
      createConversation(agentId, 'New Chat');
    } else if (agentId && !activeConversationId) {
      const latest = conversations[conversations.length - 1];
      if (latest) setActiveConversation(latest.id);
    }
  }, [agentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || !agentId || !activeConversationId || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      role: 'user',
      content: input.trim(),
      timestamp: Date.now(),
    };

    addMessage(agentId, activeConversationId, userMessage);
    setInput('');
    setIsLoading(true);

    const assistantMsgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const loadingMessage: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    };
    addMessage(agentId, activeConversationId, loadingMessage);

    try {
      const response: AgentResponse = await invoke('query_agent', {
        agentId,
        query: userMessage.content,
        context: null,
      });

      updateMessage(agentId, activeConversationId, assistantMsgId, {
        content: response.content,
        citations: response.citations?.map((c) => ({
          documentId: c.document_id,
          chunkId: c.chunk_id,
          score: c.score,
          excerpt: c.excerpt,
        })),
        isStreaming: false,
        metadata: response.metadata,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      updateMessage(agentId, activeConversationId, assistantMsgId, {
        content: '',
        isStreaming: false,
        error: errorMsg,
      });
      toast('error', 'Query failed', errorMsg);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }, [input, agentId, activeConversationId, isLoading, addMessage, updateMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleNewConversation = () => {
    if (!agentId) return;
    createConversation(agentId, `Chat ${conversations.length + 1}`);
  };

  const handleDeleteConversation = (convId: string) => {
    if (!agentId) return;
    deleteConversation(agentId, convId);
    const remaining = getConversations(agentId);
    if (remaining.length > 0) {
      setActiveConversation(remaining[remaining.length - 1].id);
    }
  };

  if (!agentId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">No agent selected</p>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Conversation Sidebar */}
      {showSidebar && (
        <div className="w-64 border-r border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex flex-col">
          <div className="p-3 border-b border-gray-200 dark:border-gray-700">
            <button
              onClick={handleNewConversation}
              className="w-full flex items-center gap-2 px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onClick={() => setActiveConversation(conv.id)}
                onDelete={() => handleDeleteConversation(conv.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="h-14 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center px-4 gap-3">
          <Link
            to="/agents"
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <button
            onClick={() => setShowSidebar(!showSidebar)}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <MessageSquare className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div className="flex-1">
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">
              {agent?.name || 'Loading...'}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {agent?.status === 'running' ? (
                <span className="text-green-500">Online</span>
              ) : (
                <span className="text-gray-400">Offline</span>
              )}
              {agent?.model?.path && ` - ${agent.model.path.split('/').pop()}`}
            </p>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto">
          {activeConversation?.messages.length === 0 ? (
            <EmptyState agentName={agent?.name} />
          ) : (
            <div className="max-w-3xl mx-auto py-6 px-4 space-y-6">
              {activeConversation?.messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-3">
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    agent?.status === 'running'
                      ? 'Type your message... (Shift+Enter for new line)'
                      : 'Agent is not running. Start it first.'
                  }
                  disabled={agent?.status !== 'running' || isLoading}
                  rows={1}
                  className={cn(
                    'w-full px-4 py-3 pr-12 rounded-xl border border-gray-300 dark:border-gray-600',
                    'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100',
                    'placeholder-gray-400 dark:placeholder-gray-500',
                    'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent',
                    'resize-none max-h-40 text-sm',
                    'disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                  style={{
                    height: 'auto',
                    minHeight: '44px',
                  }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
                  }}
                />
              </div>
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading || agent?.status !== 'running'}
                className={cn(
                  'p-3 rounded-xl transition-colors',
                  input.trim() && !isLoading
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                )}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ agentName }: { agentName?: string }) {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center max-w-md">
        <Bot className="w-16 h-16 text-primary-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Chat with {agentName || 'Agent'}
        </h3>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Start a conversation by typing a message below. The agent will use its
          configured model and knowledge base to generate responses.
        </p>
      </div>
    </div>
  );
}

function ConversationItem({
  conversation,
  isActive,
  onClick,
  onDelete,
}: {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors',
        isActive
          ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
      )}
    >
      <MessageSquare className="w-4 h-4 shrink-0" />
      <span className="flex-1 text-sm truncate">{conversation.title}</span>
      <span className="text-xs text-gray-400 shrink-0">
        {conversation.messages.length}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="hidden group-hover:block p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may not be available in Tauri
    }
  };

  if (message.isStreaming) {
    return (
      <div className="flex gap-3">
        <div className="w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5 text-primary-600 dark:text-primary-400" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Thinking...
          </div>
        </div>
      </div>
    );
  }

  if (message.error) {
    return (
      <div className="flex gap-3">
        <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5 text-red-600 dark:text-red-400" />
        </div>
        <div className="flex-1">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
            <p className="text-sm text-red-600 dark:text-red-400 font-medium">Error</p>
            <p className="text-sm text-red-500 dark:text-red-300 mt-1">{message.error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      <div
        className={cn(
          'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
          isUser
            ? 'bg-gray-200 dark:bg-gray-600'
            : 'bg-primary-100 dark:bg-primary-900/30'
        )}
      >
        {isUser ? (
          <User className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        ) : (
          <Bot className="w-5 h-5 text-primary-600 dark:text-primary-400" />
        )}
      </div>

      <div className={cn('flex-1 max-w-[80%]', isUser && 'flex flex-col items-end')}>
        <div
          className={cn(
            'rounded-xl px-4 py-3 text-sm',
            isUser
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
          )}
        >
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        </div>

        {/* Citations */}
        {message.citations && message.citations.length > 0 && (
          <div className="mt-2 space-y-1">
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Sources:</p>
            {message.citations.map((citation, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded text-xs"
              >
                <FileText className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-gray-600 dark:text-gray-300 truncate">
                    {citation.excerpt}
                  </p>
                  <p className="text-gray-400 mt-0.5">
                    Relevance: {(citation.score * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        {!isUser && message.content && (
          <div className="flex items-center gap-1 mt-1">
            <button
              onClick={handleCopy}
              className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              title="Copy"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <span className="text-xs text-gray-400">
              {new Date(message.timestamp).toLocaleTimeString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
