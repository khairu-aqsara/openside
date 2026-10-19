import { PAGE_MESSAGE, readDocument } from '@/lib/page';

/** Gives the side panel the open page's text when Chat asks about the page. */
export default defineContentScript({
  matches: ['<all_urls>'],
  // youtube.content.ts answers on YouTube, with the video transcript.
  excludeMatches: ['https://www.youtube.com/*'],
  main() {
    browser.runtime.onMessage.addListener((msg: { type?: string; text?: boolean }, _sender, reply) => {
      if (msg?.type === PAGE_MESSAGE) reply(readDocument(!!msg.text));
    });
  },
});
