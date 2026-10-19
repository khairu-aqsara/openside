import css from '@/assets/page.css?inline';
import EmailReply from '@/components/page/EmailReply';
import { mountPageUi } from '@/components/page/kit';

export default defineContentScript({
  matches: ['https://mail.google.com/*', 'https://outlook.live.com/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*'],
  cssInjectionMode: 'manual',
  main: (ctx) => mountPageUi(ctx, 'openside-email', css, <EmailReply />),
});
