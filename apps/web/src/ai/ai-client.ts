import { getAIProvider, getAPIKey } from './api-key-store';

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}

export async function streamCompletion(
  messages: AIMessage[],
  systemPrompt: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal | null,
): Promise<void> {
  const provider = getAIProvider();
  const key = getAPIKey(provider);

  if (!key) {
    callbacks.onError('No API key configured. Click ⚙ to add your API key.');
    return;
  }

  try {
    if (provider === 'claude') {
      await streamClaude(messages, systemPrompt, key, callbacks, signal);
    } else {
      await streamOpenAI(messages, systemPrompt, key, callbacks, signal);
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return;
    callbacks.onError(err instanceof Error ? err.message : String(err));
  }
}

async function streamClaude(
  messages: AIMessage[],
  systemPrompt: string,
  key: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal | null,
): Promise<void> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      messages,
      stream: true,
    }),
    signal: signal ?? null,
  });

  if (!res.ok) {
    const text = await res.text();
    callbacks.onError(`Claude API error ${res.status}: ${text}`);
    return;
  }

  await consumeSSE(res, callbacks, (data) => {
    try {
      const evt = JSON.parse(data) as {
        type: string;
        delta?: { type: string; text?: string };
      };
      if (
        evt.type === 'content_block_delta' &&
        evt.delta?.type === 'text_delta' &&
        evt.delta.text
      ) {
        callbacks.onToken(evt.delta.text);
      }
    } catch {
      /* malformed chunk */
    }
  });
}

async function streamOpenAI(
  messages: AIMessage[],
  systemPrompt: string,
  key: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal | null,
): Promise<void> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      stream: true,
    }),
    signal: signal ?? null,
  });

  if (!res.ok) {
    const text = await res.text();
    callbacks.onError(`OpenAI API error ${res.status}: ${text}`);
    return;
  }

  await consumeSSE(res, callbacks, (data) => {
    if (data === '[DONE]') return;
    try {
      const evt = JSON.parse(data) as { choices: { delta: { content?: string } }[] };
      const token = evt.choices[0]?.delta?.content;
      if (token) callbacks.onToken(token);
    } catch {
      /* malformed chunk */
    }
  });
}

async function consumeSSE(
  res: Response,
  callbacks: StreamCallbacks,
  handleData: (data: string) => void,
): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError('No response body');
    return;
  }

  const decoder = new TextDecoder();
  let buf = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';

      for (const line of lines) {
        if (line.startsWith('data: ')) handleData(line.slice(6));
      }
    }
  } finally {
    reader.releaseLock();
  }

  callbacks.onDone();
}

/** Extract the first OpenSCAD code block from a response string. */
export function extractOpenSCADCode(text: string): string | null {
  const m = /```(?:openscad)?\n([\s\S]*?)```/i.exec(text);
  return m ? (m[1]?.trimEnd() ?? null) : null;
}
