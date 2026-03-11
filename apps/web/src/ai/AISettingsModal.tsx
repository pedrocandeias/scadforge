import { useState } from 'react';
import { getAIProvider, setAIProvider, getAPIKey, setAPIKey, type AIProvider } from './api-key-store';

interface Props {
  onClose: () => void;
}

export function AISettingsModal({ onClose }: Props) {
  const [provider, setProviderState] = useState<AIProvider>(getAIProvider);
  const [claudeKey, setClaudeKey]     = useState(() => getAPIKey('claude'));
  const [openaiKey, setOpenAIKey]     = useState(() => getAPIKey('openai'));
  const [showKeys, setShowKeys]       = useState(false);

  function save() {
    setAIProvider(provider);
    setAPIKey('claude', claudeKey.trim());
    setAPIKey('openai', openaiKey.trim());
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-[420px] rounded-lg border border-gray-700 bg-gray-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-700 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">AI Assistant Settings</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white"
          >✕</button>
        </div>

        <div className="space-y-4 p-4">
          {/* Provider selector */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-400">Provider</label>
            <div className="flex gap-2">
              {(['claude', 'openai'] as AIProvider[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setProviderState(p)}
                  className={`flex-1 rounded border py-1.5 text-xs capitalize transition-colors ${
                    provider === p
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-gray-600 text-gray-400 hover:border-gray-500 hover:text-gray-200'
                  }`}
                >
                  {p === 'claude' ? 'Anthropic Claude' : 'OpenAI'}
                </button>
              ))}
            </div>
          </div>

          {/* Claude key */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-400">
              Anthropic API Key
            </label>
            <input
              type={showKeys ? 'text' : 'password'}
              value={claudeKey}
              onChange={(e) => setClaudeKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full rounded border border-gray-600 bg-gray-800 px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* OpenAI key */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-gray-400">
              OpenAI API Key
            </label>
            <input
              type={showKeys ? 'text' : 'password'}
              value={openaiKey}
              onChange={(e) => setOpenAIKey(e.target.value)}
              placeholder="sk-..."
              className="w-full rounded border border-gray-600 bg-gray-800 px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Show/hide toggle */}
          <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-400">
            <input
              type="checkbox"
              checked={showKeys}
              onChange={(e) => setShowKeys(e.target.checked)}
              className="accent-blue-500"
            />
            Show API keys
          </label>

          <p className="text-[11px] text-gray-500">
            Keys are stored only in your browser's localStorage and are never sent to any server
            other than the chosen AI provider.
          </p>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-gray-700 px-4 py-3">
          <button
            onClick={onClose}
            className="rounded px-3 py-1.5 text-xs text-gray-400 hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={save}
            className="rounded bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-500"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
