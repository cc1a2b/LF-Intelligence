import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  citations?: ChatCitation[];
  metadata?: Record<string, unknown>;
  isStreaming?: boolean;
  error?: string;
}

export interface ChatCitation {
  documentId: string;
  chunkId: string;
  score: number;
  excerpt: string;
}

export interface Conversation {
  id: string;
  agentId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

interface ChatStore {
  conversations: Record<string, Conversation[]>;
  activeConversationId: string | null;

  getConversations: (agentId: string) => Conversation[];
  getActiveConversation: () => Conversation | null;
  createConversation: (agentId: string, title?: string) => string;
  deleteConversation: (agentId: string, conversationId: string) => void;
  setActiveConversation: (conversationId: string | null) => void;
  addMessage: (agentId: string, conversationId: string, message: ChatMessage) => void;
  updateMessage: (agentId: string, conversationId: string, messageId: string, update: Partial<ChatMessage>) => void;
  clearConversation: (agentId: string, conversationId: string) => void;
}

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      conversations: {},
      activeConversationId: null,

      getConversations: (agentId: string) => {
        return get().conversations[agentId] || [];
      },

      getActiveConversation: () => {
        const { activeConversationId, conversations } = get();
        if (!activeConversationId) return null;
        for (const agentConvos of Object.values(conversations)) {
          const found = agentConvos.find((c) => c.id === activeConversationId);
          if (found) return found;
        }
        return null;
      },

      createConversation: (agentId: string, title?: string) => {
        const id = `conv_${generateId()}`;
        const conversation: Conversation = {
          id,
          agentId,
          title: title || `Conversation ${new Date().toLocaleString()}`,
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        set((state) => ({
          conversations: {
            ...state.conversations,
            [agentId]: [...(state.conversations[agentId] || []), conversation],
          },
          activeConversationId: id,
        }));

        return id;
      },

      deleteConversation: (agentId: string, conversationId: string) => {
        set((state) => ({
          conversations: {
            ...state.conversations,
            [agentId]: (state.conversations[agentId] || []).filter(
              (c) => c.id !== conversationId
            ),
          },
          activeConversationId:
            state.activeConversationId === conversationId
              ? null
              : state.activeConversationId,
        }));
      },

      setActiveConversation: (conversationId: string | null) => {
        set({ activeConversationId: conversationId });
      },

      addMessage: (agentId: string, conversationId: string, message: ChatMessage) => {
        set((state) => {
          const agentConvos = state.conversations[agentId] || [];
          const updated = agentConvos.map((conv) => {
            if (conv.id === conversationId) {
              return {
                ...conv,
                messages: [...conv.messages, message],
                updatedAt: Date.now(),
              };
            }
            return conv;
          });
          return {
            conversations: { ...state.conversations, [agentId]: updated },
          };
        });
      },

      updateMessage: (
        agentId: string,
        conversationId: string,
        messageId: string,
        update: Partial<ChatMessage>
      ) => {
        set((state) => {
          const agentConvos = state.conversations[agentId] || [];
          const updated = agentConvos.map((conv) => {
            if (conv.id === conversationId) {
              return {
                ...conv,
                messages: conv.messages.map((msg) =>
                  msg.id === messageId ? { ...msg, ...update } : msg
                ),
                updatedAt: Date.now(),
              };
            }
            return conv;
          });
          return {
            conversations: { ...state.conversations, [agentId]: updated },
          };
        });
      },

      clearConversation: (agentId: string, conversationId: string) => {
        set((state) => {
          const agentConvos = state.conversations[agentId] || [];
          const updated = agentConvos.map((conv) => {
            if (conv.id === conversationId) {
              return { ...conv, messages: [], updatedAt: Date.now() };
            }
            return conv;
          });
          return {
            conversations: { ...state.conversations, [agentId]: updated },
          };
        });
      },
    }),
    {
      name: 'lfip-chat-history',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        conversations: state.conversations,
      }),
    }
  )
);
