import { storage } from 'wxt/utils/storage';
import { createStore, del, get, set, values } from 'idb-keyval';
import { DEFAULT_PROMPTS, type Prompt } from './prompts';
import type { Chat, EmailVoice, PageTools, PendingPrompt, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: '',
  models: [],
  systemPrompt: 'You are a helpful assistant. Answer clearly and concisely. Use Markdown.',
  language: 'English',
  theme: 'Light',
};

// New key: the earlier multi-provider settings had a different shape.
export const settingsItem = storage.defineItem<Settings>('local:config', {
  fallback: DEFAULT_SETTINGS,
});

/** Prompt queued by the context menu. The side panel picks it up and clears it. */
export const pendingPromptItem = storage.defineItem<PendingPrompt | null>('session:pendingPrompt', {
  fallback: null,
});

/** The user's prompts for the right-click menu and the selection toolbar. */
export const promptsItem = storage.defineItem<Prompt[]>('local:prompts', { fallback: DEFAULT_PROMPTS });

export const DEFAULT_PAGE_TOOLS: PageTools = { toolbar: true, emailReply: true, hiddenSites: [] };

/** Switches for the tools that OpenSide shows inside web pages. */
export const pageToolsItem = storage.defineItem<PageTools>('local:pageTools', { fallback: DEFAULT_PAGE_TOOLS });

/** Last voice settings of the email AI Reply panel. */
export const emailVoiceItem = storage.defineItem<EmailVoice>('local:emailVoice', {
  fallback: { tone: 'Friendly', length: 'Medium', role: 'Colleague' },
});

// Opened on first use: content scripts import this file, and they must not create a database in the page's origin.
let chatDb: ReturnType<typeof createStore> | undefined;
const chatStore = () => (chatDb ??= createStore('openside', 'chats'));

export async function saveChat(chat: Chat): Promise<void> {
  await set(chat.id, chat, chatStore());
}

export function loadChat(id: string): Promise<Chat | undefined> {
  return get<Chat>(id, chatStore());
}

export async function listChats(): Promise<Chat[]> {
  const all = await values<Chat>(chatStore());
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteChat(id: string): Promise<void> {
  return del(id, chatStore());
}
