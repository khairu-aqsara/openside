import { PAGE_MESSAGE, readDocument } from '@/lib/page';
import { SEEK_MESSAGE, readVideo, videoId, videoTitle } from '@/lib/youtube';

/** Answers the page reader's message on YouTube, with the video transcript instead of the page text. Seeks the player for chat time stamps. */
export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  // Start early, so the observer sees the player's first caption request.
  runAt: 'document_start',
  main() {
    const captions = new Map<string, string>();
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.name.includes('/api/timedtext')) continue;
        const v = new URL(entry.name).searchParams.get('v');
        if (v) captions.set(v, entry.name);
      }
    }).observe({ type: 'resource', buffered: true });

    browser.runtime.onMessage.addListener((msg: { type?: string; text?: boolean }, _sender, reply) => {
      if (msg?.type !== PAGE_MESSAGE) return;
      const id = videoId(location.href);
      if (!id) {
        reply(readDocument(!!msg.text));
      } else if (!msg.text) {
        const page = readDocument(false);
        reply({ ...page, title: videoTitle(page.title), video: true });
      } else {
        void readVideo(id, captions).then(reply);
        return true; // Keeps the channel open for the async reply.
      }
    });

    browser.runtime.onMessage.addListener((msg: { type?: string; id?: string; seconds?: number }, _sender, reply) => {
      if (msg?.type !== SEEK_MESSAGE) return;
      const video = document.querySelector<HTMLVideoElement>('#movie_player video');
      if (!video || videoId(location.href) !== msg.id) return reply(false);
      video.currentTime = msg.seconds ?? 0;
      void video.play().catch(() => undefined);
      reply(true);
    });
  },
});
