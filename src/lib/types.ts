import type { PageText } from './page';

export interface Settings {
  /** Base URL of any OpenAI-compatible API, for example https://api.openai.com/v1 */
  baseUrl: string;
  apiKey: string;
  /** API key saved per base URL, so switching providers restores the right key. Missing in older settings. */
  keys?: Record<string, string>;
  /** Currently selected model id. */
  model: string;
  /** Model ids loaded from the endpoint's /models route. */
  models: string[];
  systemPrompt: string;
  /** Target language for the translate action. */
  language: string;
  /** Color theme. Missing in settings saved before the option existed, which means Light. */
  theme?: Theme;
}

export const THEMES = ['Light', 'Dark', 'System'] as const;
export type Theme = (typeof THEMES)[number];

/** One-click base URLs. Any other OpenAI-compatible URL can be typed. */
export const PRESETS: Array<{ label: string; baseUrl: string; keyUrl?: string; color: string }> = [
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', color: '#10a37f' },
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', color: '#6467f2' },
  { label: 'Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', keyUrl: 'https://aistudio.google.com/apikey', color: '#3b82f6' },
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', color: '#4d6bfe' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', color: '#f55036' },
  { label: 'Ollama', baseUrl: 'http://localhost:11434/v1', color: '#52525b' },
  { label: 'Command Code', baseUrl: 'https://api.commandcode.ai/provider/v1', color: '#18181b' },
];

export const LANGUAGES = [
  'English', 'Chinese (Simplified)', 'Chinese (Traditional)', 'Spanish', 'French', 'German', 'Japanese', 'Korean',
  'Portuguese', 'Russian', 'Arabic', 'Hindi', 'Indonesian', 'Italian', 'Turkish', 'Vietnamese', 'Malay',
] as const;

export const TONES = ['Professional', 'Friendly', 'Casual', 'Formal', 'Persuasive', 'Humorous'] as const;

export type Role = 'user' | 'assistant';

export interface Message {
  id: string;
  role: Role;
  content: string;
  /** Files sent with a user message. */
  attachments?: Attachment[];
  createdAt: number;
  model?: string;
  error?: string;
}

/** A file attached to a chat message. Images keep a JPEG data URL; PDFs and text files keep their text. */
export interface Attachment {
  id: string;
  name: string;
  kind: 'image' | 'text';
  data: string;
  /** The text was longer than the limit and was cut. */
  truncated?: boolean;
  /** Set when the attachment is the text of a web page, not a file. */
  url?: string;
}

export interface Chat {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

/** A prompt handed from the background script (context menu, YouTube button) to the side panel. */
export interface PendingPrompt {
  prompt: string;
  createdAt: number;
  /** Page text the side panel sends with the prompt, as an attachment. */
  page?: PageText;
}

export interface PageTools {
  /** Show the toolbar when the user selects text on a page. */
  toolbar: boolean;
  /** Show the AI Reply button in Gmail and Outlook. */
  emailReply: boolean;
  /** Hostnames where the user hid the toolbar. */
  hiddenSites: string[];
}

export interface EmailVoice {
  tone: string;
  length: string;
  role: string;
}
