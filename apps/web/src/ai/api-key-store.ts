export type AIProvider = 'claude' | 'openai';

const KEY_PROVIDER = 'openscad-studio-ai-provider';
const KEY_CLAUDE   = 'openscad-studio-api-key-claude';
const KEY_OPENAI   = 'openscad-studio-api-key-openai';

export function getAIProvider(): AIProvider {
  return (localStorage.getItem(KEY_PROVIDER) as AIProvider) ?? 'claude';
}

export function setAIProvider(p: AIProvider): void {
  localStorage.setItem(KEY_PROVIDER, p);
}

export function getAPIKey(provider: AIProvider): string {
  return localStorage.getItem(provider === 'claude' ? KEY_CLAUDE : KEY_OPENAI) ?? '';
}

export function setAPIKey(provider: AIProvider, key: string): void {
  localStorage.setItem(provider === 'claude' ? KEY_CLAUDE : KEY_OPENAI, key);
}
