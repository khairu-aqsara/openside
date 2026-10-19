import { readDocument, type PageText } from './page';

/** The video id of a YouTube watch page, or null for any other page. */
export function videoId(href: string): string | null {
  const url = new URL(href);
  return url.hostname === 'www.youtube.com' && url.pathname === '/watch' ? url.searchParams.get('v') : null;
}

/** "(3) Title - YouTube" becomes "Title". */
export function videoTitle(title: string): string {
  return title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '');
}

/** Message the YouTube content script answers: it moves the player to `seconds` when it shows video `id`. */
export const SEEK_MESSAGE = 'openside:seek';

/** "3:12" or "1:03:12" in seconds. */
export function toSeconds(time: string): number {
  return time.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** Plays the video from `at` seconds in the active tab. When the tab shows another page, a new tab opens the video there. */
export async function seekVideo(url: string, at: number): Promise<void> {
  const id = videoId(url);
  if (!id) return;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const done = tab?.id !== undefined && (await browser.tabs.sendMessage(tab.id, { type: SEEK_MESSAGE, id, seconds: at }).catch(() => false));
  if (!done) await browser.tabs.create({ url: `https://www.youtube.com/watch?v=${id}&t=${at}s` });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The caption URL the player requested for the video. YouTube rejects caption requests without
 * the player's token, so OpenSide reuses the player's own URL. When the player has not loaded
 * captions yet, pressing CC makes it load them; OpenSide then puts CC back as it was.
 */
async function captionUrl(id: string, captions: Map<string, string>): Promise<string | null> {
  if (captions.has(id)) return captions.get(id)!;
  const cc = document.querySelector<HTMLButtonElement>('#movie_player .ytp-subtitles-button');
  // The player hides the CC button when the video has no captions.
  if (!cc || getComputedStyle(cc).display === 'none') return null;
  const wasOn = cc.getAttribute('aria-pressed') === 'true';
  cc.click();
  if (wasOn) cc.click();
  for (let i = 0; i < 50 && !captions.has(id); i++) await sleep(100);
  if (!wasOn && cc.getAttribute('aria-pressed') === 'true') cc.click();
  return captions.get(id) ?? null;
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

/** Fetches the captions as json3 and joins them into paragraphs of about 30 seconds, each with its start time. */
async function fetchTranscript(captionUrl: string): Promise<string> {
  const url = new URL(captionUrl);
  url.searchParams.set('fmt', 'json3');
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) return '';
  const data = (await res.json()) as { events?: { tStartMs?: number; segs?: { utf8?: string }[] }[] };
  const lines: string[] = [];
  let start = -1;
  let para = '';
  for (const e of data.events ?? []) {
    const text = (e.segs ?? []).map((s) => s.utf8 ?? '').join('').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const ms = e.tStartMs ?? 0;
    if (para && ms - start >= 30_000) {
      lines.push(`[${clock(start)}] ${para}`);
      para = '';
    }
    if (!para) start = ms;
    para = para ? `${para} ${text}` : text;
  }
  if (para) lines.push(`[${clock(start)}] ${para}`);
  return lines.join('\n');
}

/** The video's transcript, or the page text when the video has no captions. */
export async function readVideo(id: string, captions: Map<string, string>): Promise<PageText> {
  const page = readDocument(true);
  const title = videoTitle(page.title);
  const url = await captionUrl(id, captions);
  const transcript = url ? await fetchTranscript(url).catch(() => '') : '';
  return {
    title,
    url: page.url,
    video: true,
    text: transcript
      ? `Transcript of the YouTube video "${title}". Each paragraph starts with its time. When you refer to a part of the video, give its time in square brackets, like [3:12].\n\n${transcript}`
      : `This YouTube video has no transcript. Text on the page:\n\n${page.text}`,
  };
}
