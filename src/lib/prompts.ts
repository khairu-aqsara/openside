/** Where a prompt shows: the right-click menu, the toolbar on read-only text, the toolbar in an edit box. */
export type PromptPlace = 'menu' | 'read' | 'write';

export interface Prompt {
  id: string;
  name: string;
  /** Instruction for the model. {{text}} is the selection, {{language}} the user's language, {{tone}} a tone the user picks. */
  template: string;
  places: PromptPlace[];
}

export const PLACE_LABELS: Record<PromptPlace, string> = { menu: 'Right-click', read: 'Reading', write: 'Writing' };

const ONLY = 'Keep the language of the text. Return only the new text, with no comments.';

export const DEFAULT_PROMPTS: Prompt[] = [
  { id: 'explain', name: 'Explain', template: 'Explain the following text in simple terms. Answer in {{language}}.\n\n{{text}}', places: ['menu', 'read'] },
  { id: 'summarize', name: 'Summarize', template: 'Summarize the following text in a few bullet points. Answer in {{language}}.\n\n{{text}}', places: ['menu', 'read'] },
  { id: 'translate', name: 'Translate', template: 'Translate the following text into {{language}}. Return only the translation.\n\n{{text}}', places: ['menu', 'read', 'write'] },
  { id: 'answer', name: 'Answer this question', template: 'Answer the following question. Answer in {{language}}.\n\n{{text}}', places: ['read'] },
  { id: 'improve', name: 'Improve writing', template: `Rewrite the following text so it is clearer and more natural. Keep the meaning. ${ONLY}\n\n{{text}}`, places: ['menu', 'write'] },
  { id: 'grammar', name: 'Fix spelling and grammar', template: `Fix the spelling and grammar in the following text. Change nothing else. ${ONLY}\n\n{{text}}`, places: ['menu', 'write'] },
  { id: 'tone', name: 'Change tone', template: `Rewrite the following text in a {{tone}} tone. Keep the meaning. ${ONLY}\n\n{{text}}`, places: ['menu', 'write'] },
  { id: 'shorter', name: 'Make shorter', template: `Make the following text shorter. Keep the key points. ${ONLY}\n\n{{text}}`, places: ['write'] },
  { id: 'longer', name: 'Make longer', template: `Make the following text longer with more detail. Keep the meaning. ${ONLY}\n\n{{text}}`, places: ['write'] },
  { id: 'continue', name: 'Continue writing', template: 'Continue the following text with one or two sentences in the same style and language. Return only the new sentences.\n\n{{text}}', places: ['write'] },
];

export const needsTone = (p: Prompt) => p.template.includes('{{tone}}');

/** Fills the template. A template without {{text}} gets the text appended. */
export function renderPrompt(p: Prompt, vars: { text: string; language: string; tone?: string }): string {
  const template = p.template.includes('{{text}}') ? p.template : `${p.template}\n\n{{text}}`;
  // Functions as replacements, so a "$&" in the selected text stays literal.
  return template
    .replaceAll('{{language}}', () => vars.language || 'English')
    .replaceAll('{{tone}}', () => (vars.tone ?? 'professional').toLowerCase())
    .replaceAll('{{text}}', () => vars.text);
}

export function summarizePagePrompt(title: string, url: string, body: string): string {
  return `Summarize this web page.\n\nTitle: ${title}\nURL: ${url}\n\nGive a short overview, then the key points as bullets.\n\nPage text:\n${body}`;
}

/** Sent with the video transcript as an attachment. */
export const SUMMARIZE_VIDEO_PROMPT =
  'Summarize this video. Give a short overview, then the key points as bullets. Start each bullet with the time where that point begins, like [3:12].';
