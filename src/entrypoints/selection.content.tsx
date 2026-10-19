import css from '@/assets/page.css?inline';
import SelectionToolbar from '@/components/page/SelectionToolbar';
import { mountPageUi } from '@/components/page/kit';

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'manual',
  main: (ctx) => mountPageUi(ctx, 'openside-toolbar', css, <SelectionToolbar />),
});
