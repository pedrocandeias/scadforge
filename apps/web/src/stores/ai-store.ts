import { create } from 'zustand';

export type AITab = 'chat' | 'generate' | 'explain';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
}

interface AIStore {
  activeTab: AITab;
  messages: ChatMessage[];
  isLoading: boolean;
  /** Generated source waiting for user to accept/discard (Generate tab). */
  pendingSource: string | null;
  /** Streamed explanation text (Explain tab). */
  explainContent: string;
  explainStreaming: boolean;

  setActiveTab: (tab: AITab) => void;
  addMessage: (msg: ChatMessage) => void;
  appendToken: (id: string, token: string) => void;
  finalizeMessage: (id: string) => void;
  clearMessages: () => void;
  setLoading: (loading: boolean) => void;
  setPendingSource: (source: string | null) => void;
  setExplainContent: (text: string, streaming: boolean) => void;
  appendExplainToken: (token: string) => void;
  finalizeExplain: () => void;
}

export const useAIStore = create<AIStore>((set) => ({
  activeTab: 'chat',
  messages: [],
  isLoading: false,
  pendingSource: null,
  explainContent: '',
  explainStreaming: false,

  setActiveTab: (tab) => set({ activeTab: tab }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  appendToken: (id, token) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, content: m.content + token } : m,
      ),
    })),
  finalizeMessage: (id) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, isStreaming: false } : m,
      ),
    })),
  clearMessages: () => set({ messages: [] }),
  setLoading: (loading) => set({ isLoading: loading }),
  setPendingSource: (source) => set({ pendingSource: source }),
  setExplainContent: (text, streaming) =>
    set({ explainContent: text, explainStreaming: streaming }),
  appendExplainToken: (token) =>
    set((s) => ({ explainContent: s.explainContent + token })),
  finalizeExplain: () => set({ explainStreaming: false }),
}));
