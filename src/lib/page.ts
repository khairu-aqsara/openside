/** Message the page-reader content script answers. See entrypoints/page-reader.content.ts. */
export const PAGE_MESSAGE = 'openside:page';

export interface PageText {
  title: string;
  url: string;
  text: string;
  /** A YouTube video page. Its text is the transcript. */
  video?: boolean;
}

/** Runs in the page. It must stay self-contained, because scripting.executeScript serialises it. */
export function readDocument(withText: boolean): PageText {
  return { title: document.title, url: location.href, text: withText ? (document.body?.innerText ?? '') : '' };
}

/** Asks the page-reader content script, then tries executeScript. Returns null when the page cannot be read. */
export async function readTab(tabId: number, withText: boolean): Promise<PageText | null> {
  try {
    const page = (await browser.tabs.sendMessage(tabId, { type: PAGE_MESSAGE, text: withText })) as PageText | undefined;
    if (page) return page;
  } catch {
    // No content script: the page loaded before OpenSide, or Chrome blocks scripts on it.
  }
  try {
    const [res] = await browser.scripting.executeScript({ target: { tabId }, func: readDocument, args: [withText] });
    return (res?.result as PageText | undefined) ?? null;
  } catch {
    return null;
  }
}
