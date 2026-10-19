import type { ChatTurn } from './providers';

/** Port name for streaming a reply to a content script. */
export const GENERATE_PORT = 'openside:generate';
/** Runtime message that asks the background script to open the settings page. */
export const OPEN_OPTIONS = 'openside:open-options';
/** Runtime message from the YouTube button: open the side panel and summarize the sender's video. */
export const SUMMARIZE_VIDEO = 'openside:summarize-video';

export interface PortRequest {
  messages: ChatTurn[];
}

export type PortReply = { type: 'chunk'; text: string } | { type: 'done' } | { type: 'error'; message: string };

const RELOAD = 'OpenSide was updated or stopped. Reload this page and try again.';

/**
 * Streams a reply through the background script. Content scripts cannot call the
 * provider themselves, because the page's CORS rules apply to their requests.
 */
export async function* streamRemote(messages: ChatTurn[], signal: AbortSignal): AsyncGenerator<string> {
  let port: ReturnType<typeof browser.runtime.connect>;
  try {
    port = browser.runtime.connect({ name: GENERATE_PORT });
  } catch {
    throw new Error(RELOAD);
  }
  const queue: PortReply[] = [];
  let closed = false;
  let wake: (() => void) | null = null;
  port.onMessage.addListener((m: PortReply) => {
    queue.push(m);
    wake?.();
  });
  port.onDisconnect.addListener(() => {
    closed = true;
    wake?.();
  });
  const onAbort = () => wake?.();
  signal.addEventListener('abort', onAbort);
  port.postMessage({ messages } satisfies PortRequest);
  try {
    while (true) {
      const m = queue.shift();
      if (m?.type === 'chunk') yield m.text;
      else if (m?.type === 'done') return;
      else if (m?.type === 'error') throw new Error(m.message);
      else if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      else if (closed) throw new Error(RELOAD);
      else await new Promise<void>((resolve) => (wake = resolve));
    }
  } finally {
    signal.removeEventListener('abort', onAbort);
    port.disconnect();
  }
}

export function openOptions(): void {
  browser.runtime.sendMessage(OPEN_OPTIONS).catch(() => undefined);
}
