import css from '@/assets/page.css?inline';
import VideoButton from '@/components/page/VideoButton';
import { mountPageUi } from '@/components/page/kit';

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  cssInjectionMode: 'manual',
  // Under the video title. YouTube keeps this element while the user moves between videos.
  main: (ctx) => mountPageUi(ctx, 'openside-video', css, <VideoButton />, 'ytd-watch-metadata #title-row > #title'),
});
