import { useEffect, useRef, useState } from 'react';
import { useAIStore } from '../stores/ai-store';
import { useSourceStore } from '../stores/source-store';
import { streamCompletion, type AIMessage } from './ai-client';
import { MessageRenderer } from './MessageRenderer';

const SYSTEM_PROMPT = (source: string) =>
  `You are an expert OpenSCAD programmer and 3D modelling assistant in OpenSCAD Studio.

The user is currently working on this OpenSCAD model:
\`\`\`openscad
${source}
\`\`\`

Respond concisely. When providing OpenSCAD code, always use \`\`\`openscad code blocks so the user can apply it directly.`;

let _msgId = 0;
const nextId = () => String(++_msgId);

export function ChatTab() {
  const { messages, isLoading, addMessage, appendToken, finalizeMessage, clearMessages, setLoading } =
    useAIStore();

  const [input, setInput] = useState('');
  const bottomRef   = useRef<HTMLDivElement>(null);
  const abortRef    = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');

    const userMsg: ReturnType<typeof useAIStore.getState>['messages'][0] = {
      id: nextId(),
      role: 'user',
      content: text,
    };
    addMessage(userMsg);

    const assistantId = nextId();
    addMessage({ id: assistantId, role: 'assistant', content: '', isStreaming: true });
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const history: AIMessage[] = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: text },
    ];
    const source = useSourceStore.getState().source;

    await streamCompletion(
      history,
      SYSTEM_PROMPT(source),
      {
        onToken: (token) => appendToken(assistantId, token),
        onDone: () => {
          finalizeMessage(assistantId);
          setLoading(false);
        },
        onError: (err) => {
          finalizeMessage(assistantId);
          appendToken(assistantId, `\n\n⚠ ${err}`);
          setLoading(false);
        },
      },
      controller.signal,
    );

    abortRef.current = null;
  }

  function stop() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <p className="mt-8 text-center text-xs text-gray-500">
            Ask anything about your OpenSCAD model.<br />
            The AI always sees your current source.
          </p>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-lg px-3 py-2 ${
                msg.role === 'user'
                  ? 'bg-blue-600/80 text-white'
                  : 'bg-gray-800 text-gray-200'
              }`}
            >
              {msg.role === 'user' ? (
                <p className="whitespace-pre-wrap text-xs">{msg.content}</p>
              ) : (
                <MessageRenderer content={msg.content} isStreaming={msg.isStreaming} />
              )}
              {msg.isStreaming && (
                <span className="mt-1 inline-block h-2 w-1 animate-pulse bg-blue-400" />
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-700 p-2">
        <div className="flex gap-1.5">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about your model… (Enter to send)"
            rows={2}
            className="flex-1 resize-none rounded border border-gray-600 bg-gray-800 px-2 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:border-blue-500 focus:outline-none"
          />
          <div className="flex flex-col gap-1">
            {isLoading ? (
              <button
                onClick={stop}
                className="rounded bg-red-700/80 px-2 py-1 text-xs text-white hover:bg-red-600"
              >
                Stop
              </button>
            ) : (
              <button
                onClick={() => void send()}
                disabled={!input.trim()}
                className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Send
              </button>
            )}
            <button
              onClick={clearMessages}
              title="Clear chat"
              className="rounded px-2 py-1 text-[10px] text-gray-500 hover:bg-gray-700 hover:text-gray-300"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
