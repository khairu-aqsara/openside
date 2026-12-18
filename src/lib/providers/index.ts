import type { Settings } from '../types';
import { sseData } from './sse';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string | ContentPart[];
}

const trimSlash = (url: string) => url.trim().replace(/\/+$/, '');

export function isConfigured(s: Settings): boolean {
  return s.baseUrl.trim() !== '' && s.model.trim() !== '';
}

/** Match pattern for the endpoint's host. Chrome ignores the port in match patterns. */
function originPattern(baseUrl: string): string {
  const u = new URL(trimSlash(baseUrl));
  return `${u.protocol}//${u.hostname}/*`;
}

/**
 * Asks the user to allow the extension to call this endpoint. Extension pages skip
 * CORS checks for hosts they hold permission for. Call it from a click handler.
 * A refusal or an error is not fatal: endpoints that send CORS headers still work.
 */
export async function ensureHostAccess(baseUrl: string): Promise<void> {
  const origins = [originPattern(baseUrl)];
  try {
    if (!(await browser.permissions.contains({ origins }))) await browser.permissions.request({ origins });
  } catch (e) {
    console.warn('Host access request failed; continuing without it.', e);
  }
}

function authHeaders(apiKey: string): Record<string, string> {
  return apiKey.trim() ? { Authorization: `Bearer ${apiKey.trim()}` } : {};
}

/**
 * CommandCode needs one session ID per conversation, so requests in that conversation share
 * its prompt cache. Other providers do not get the header: a custom header can make an
 * endpoint without host access refuse the CORS preflight.
 */
function sessionHeaders(baseUrl: string, sessionId: string): Record<string, string> {
  return new URL(trimSlash(baseUrl)).hostname.endsWith('commandcode.ai') ? { 'CommandCode-Session-Id': sessionId } : {};
}

const STATUS_HINTS: Record<number, string> = {
  401: 'Check your API key in Settings.',
  403: 'Your key has no access to this model or endpoint.',
  404: 'Check the endpoint URL and the selected model.',
  429: 'You hit a rate limit or ran out of credit. Wait a moment or check your plan.',
};

async function failIfBad(res: Response): Promise<void> {
  if (res.ok) return;
  const body = await res.text().catch(() => '');
  // Most providers send { error: { message } }; show that text instead of raw JSON.
  let detail = body.slice(0, 300);
  try {
    const json = JSON.parse(body);
    detail = json?.error?.message ?? json?.message ?? (typeof json?.error === 'string' ? json.error : detail);
  } catch {
    // Not JSON, keep the plain text.
  }
  const hint = body.includes('session_id_required')
    ? 'The endpoint needs a session ID. OpenSide sends one only to commandcode.ai hosts.'
    : (STATUS_HINTS[res.status] ?? (res.status >= 500 ? 'The provider has a problem. Try again later.' : ''));
  throw new Error([`${detail || 'Request failed.'} (${res.status})`, hint].filter(Boolean).join(' '));
}

function unreachable(baseUrl: string, cause: unknown): Error {
  if (cause instanceof TypeError) {
    return new Error(
      `Could not reach ${trimSlash(baseUrl)}. Check the URL, then press Connect in Settings and allow access if Chrome asks.`,
    );
  }
  return cause instanceof Error ? cause : new Error(String(cause));
}

/** Lists model ids from the endpoint's /models route. */
export async function fetchModels(s: Pick<Settings, 'baseUrl' | 'apiKey'>): Promise<string[]> {
  let res: Response;
  try {
    res = await fetch(`${trimSlash(s.baseUrl)}/models`, { headers: authHeaders(s.apiKey) });
  } catch (e) {
    throw unreachable(s.baseUrl, e);
  }
  await failIfBad(res);
  const json = await res.json();
  const list: unknown[] = Array.isArray(json?.data) ? json.data : Array.isArray(json?.models) ? json.models : [];
  const ids = list
    .map((m) => (typeof m === 'string' ? m : ((m as { id?: string; name?: string })?.id ?? (m as { name?: string })?.name)))
    .filter((id): id is string => typeof id === 'string' && id !== '')
    .map((id) => id.replace(/^models\//, ''));
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b));
}

export interface StreamOptions {
  settings: Settings;
  messages: ChatTurn[];
  signal?: AbortSignal;
  /** Same value for every request of one conversation. A one-shot request gets a new value. */
  sessionId?: string;
}

/** Streams the assistant reply from an OpenAI-compatible /chat/completions route. */
export async function* streamChat({
  settings,
  messages,
  signal,
  sessionId = crypto.randomUUID(),
}: StreamOptions): AsyncGenerator<string> {
  const system = settings.systemPrompt.trim();
  let res: Response;
  try {
    res = await fetch(`${trimSlash(settings.baseUrl)}/chat/completions`, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(settings.apiKey),
        ...sessionHeaders(settings.baseUrl, sessionId),
      },
      body: JSON.stringify({
        model: settings.model,
        stream: true,
        messages: system ? [{ role: 'system', content: system }, ...messages] : messages,
      }),
    });
  } catch (e) {
    throw signal?.aborted ? e : unreachable(settings.baseUrl, e);
  }
  await failIfBad(res);
  for await (const data of sseData(res)) {
    if (data === '[DONE]') return;
    const text = JSON.parse(data)?.choices?.[0]?.delta?.content;
    if (typeof text === 'string' && text) yield text;
  }
}
