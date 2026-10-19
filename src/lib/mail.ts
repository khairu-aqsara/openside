/** Reads the open email and finds the reply box. Selectors follow the live sites and can break when they change. */
export interface MailSite {
  /** The open thread as plain text, newest message last. Null when no email is open. */
  thread(): string | null;
  /** The reply box, when one is open. */
  editor(): HTMLElement | null;
  /** Clicks the site's Reply button. Returns false when it finds none. */
  openReply(): boolean;
}

const visible = (el: Element) => el.getClientRects().length > 0;
const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)].filter(visible);
const clip = (text: string) => text.replace(/\n{3,}/g, '\n\n').trim().slice(0, 6000);

const gmail: MailSite = {
  thread() {
    // Each expanded message is a div.adn with the sender in span.gD and the body in div.a3s.
    const messages = all('div[role="main"] div.adn')
      .map((m) => ({
        from: m.querySelector('span.gD')?.getAttribute('name') ?? '',
        body: (m.querySelector<HTMLElement>('div.a3s')?.innerText ?? '').trim(),
      }))
      .filter((m) => m.body);
    if (!messages.length) return null;
    const subject = all('div[role="main"] h2.hP')[0]?.textContent?.trim();
    const parts = messages.slice(-4).map((m) => `${m.from ? `From: ${m.from}\n` : ''}${clip(m.body)}`);
    return [subject ? `Subject: ${subject}` : '', ...parts].filter(Boolean).join('\n\n---\n\n');
  },
  editor: () => all('div[contenteditable="true"][role="textbox"]').at(-1) ?? null,
  openReply() {
    const button = all('div[role="main"] span.ams.bkH')[0] ?? all('div[role="main"] [role="button"][aria-label="Reply"]')[0];
    button?.click();
    return !!button;
  },
};

const outlook: MailSite = {
  thread() {
    let bodies = all('div[id^="UniqueMessageBody"]');
    if (!bodies.length) bodies = all('div[aria-label="Message body"]:not([contenteditable="true"])');
    const texts = bodies.map((b) => b.innerText.trim()).filter(Boolean);
    return texts.length ? texts.slice(-4).map(clip).join('\n\n---\n\n') : null;
  },
  editor: () => all('div[contenteditable="true"][aria-label="Message body"], div[contenteditable="true"][role="textbox"]').at(-1) ?? null,
  openReply() {
    const button = all('button[aria-label="Reply"]')[0];
    button?.click();
    return !!button;
  },
};

/** The email script only runs on Gmail and Outlook, so any other host means Gmail. */
export const mailSite = (): MailSite => (location.hostname.startsWith('outlook') ? outlook : gmail);

/** Puts the draft at the start of the reply box. Opens the reply box first when needed. */
export async function insertReply(site: MailSite, text: string): Promise<boolean> {
  let editor = site.editor();
  if (!editor && site.openReply()) {
    for (let i = 0; i < 20 && !editor; i++) {
      await new Promise((r) => setTimeout(r, 200));
      editor = site.editor();
    }
  }
  if (!editor) return false;
  editor.focus();
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(true);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  return document.execCommand('insertText', false, text);
}

export const EMAIL_TONES = ['Friendly', 'Formal', 'Casual', 'Direct', 'Confident', 'Empathetic', 'Enthusiastic', 'Witty'] as const;
export const EMAIL_LENGTHS = ['Short', 'Medium', 'Long'] as const;
export const EMAIL_ROLES = [
  'Colleague', 'Leader', 'Subordinate', 'Customer service staff', 'Sales representative', 'Project manager', 'Human resources', 'Applicant',
] as const;

const LENGTH_RULES: Record<string, string> = {
  Short: '2 or 3 sentences',
  Medium: 'one or two short paragraphs',
  Long: 'three or more paragraphs',
};

export function ideasPrompt(thread: string, language: string): string {
  return `Read the email thread below. Reply with JSON only, in this shape:
{"intent": "one sentence about what the sender of the last email wants", "ideas": ["3 or 4 short directions for my reply, each under 8 words"]}
Write the intent and the ideas in ${language || 'English'}.

Email thread:
${thread}`;
}

export interface ReplyIdeas {
  intent: string;
  ideas: string[];
}

/** Reads the JSON object out of the model's answer, which can have text or code fences around it. */
export function parseIdeas(raw: string): ReplyIdeas | null {
  try {
    const json = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const ideas = Array.isArray(json?.ideas) ? json.ideas.filter((i: unknown) => typeof i === 'string' && i.trim()) : [];
    return { intent: typeof json?.intent === 'string' ? json.intent : '', ideas: ideas.slice(0, 4) };
  } catch {
    return null;
  }
}

export function draftPrompt(thread: string, direction: string, voice: { tone: string; length: string; role: string }): string {
  return `Write a reply to the last email in the thread below.
- Write in the same language as the last email.
- Tone: ${voice.tone.toLowerCase()}. Length: ${LENGTH_RULES[voice.length] ?? LENGTH_RULES.Medium}.
- I am the sender's ${voice.role.toLowerCase()}.
- My reply should: ${direction.trim() || 'answer in the way that fits the email best'}.
- Return only the body of the reply as plain text. No subject line, no Markdown. Do not invent facts, names, or dates.

Email thread:
${thread}`;
}
