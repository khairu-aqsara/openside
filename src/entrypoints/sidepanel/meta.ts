import { BookMarked, Languages, MessageSquare, PenLine, ScanText, Settings, SpellCheck, type LucideIcon } from 'lucide-react';

/** Identity of each tab: its label, one-line description, and icon. */
export const TOOLS: Record<string, { label: string; desc: string; icon: LucideIcon }> = {
  chat: { label: 'Chat', desc: 'Talk with your AI about anything', icon: MessageSquare },
  write: { label: 'Write', desc: 'Emails, posts, replies', icon: PenLine },
  translate: { label: 'Translate', desc: 'Any language, naturally', icon: Languages },
  grammar: { label: 'Grammar', desc: 'Fix mistakes, see changes', icon: SpellCheck },
  ocr: { label: 'OCR', desc: 'Text from any image', icon: ScanText },
  prompts: { label: 'Prompts', desc: 'Right-click menu, toolbar, and email reply', icon: BookMarked },
  settings: { label: 'Settings', desc: 'Your AI connection and preferences', icon: Settings },
};

export type ToolId = 'chat' | 'write' | 'translate' | 'grammar' | 'ocr';
export type PageId = ToolId | 'prompts' | 'settings';
export const TOOL_IDS: ToolId[] = ['chat', 'write', 'translate', 'grammar', 'ocr'];
