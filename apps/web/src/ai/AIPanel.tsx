import { useState } from 'react';
import { useAIStore, type AITab } from '../stores/ai-store';
import { useRenderStore } from '../stores/render-store';
import { useUIStore } from '../stores/ui-store';
import { ChatTab } from './ChatTab';
import { GenerateTab } from './GenerateTab';
import { ExplainTab } from './ExplainTab';
import { AISettingsModal } from './AISettingsModal';

const TABS: { id: AITab; label: string }[] = [
  { id: 'chat',     label: 'Chat'     },
  { id: 'generate', label: 'Generate' },
  { id: 'explain',  label: 'Explain'  },
];

export function AIPanel() {
  const { activeTab, setActiveTab } = useAIStore();
  const { error }                   = useRenderStore();
  const { setAIPanelOpen }          = useUIStore();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="flex h-full flex-col bg-gray-900 text-gray-200">
      {/* Panel header */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-700 px-3 py-2">
        <span className="text-xs font-semibold text-gray-300">AI Assistant</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSettingsOpen(true)}
            title="AI settings"
            className="rounded p-1 text-xs text-gray-400 hover:bg-gray-700 hover:text-white"
          >⚙</button>
          <button
            onClick={() => setAIPanelOpen(false)}
            title="Close AI panel"
            className="rounded p-1 text-xs text-gray-400 hover:bg-gray-700 hover:text-white"
          >✕</button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex flex-shrink-0 border-b border-gray-700">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`relative flex-1 py-1.5 text-xs transition-colors ${
              activeTab === id
                ? 'border-b-2 border-blue-500 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {label}
            {/* Error badge on Explain tab */}
            {id === 'explain' && error && (
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-red-500" />
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'chat'     && <ChatTab />}
        {activeTab === 'generate' && <GenerateTab />}
        {activeTab === 'explain'  && <ExplainTab />}
      </div>

      {/* Settings modal */}
      {settingsOpen && <AISettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
