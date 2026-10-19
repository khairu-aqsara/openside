import { readTab } from '@/lib/page';
import { isConfigured, streamChat } from '@/lib/providers';
import { SUMMARIZE_VIDEO_PROMPT, needsTone, renderPrompt, summarizePagePrompt } from '@/lib/prompts';
import { GENERATE_PORT, OPEN_OPTIONS, SUMMARIZE_VIDEO, type PortReply, type PortRequest } from '@/lib/remote';
import { pendingPromptItem, promptsItem, settingsItem } from '@/lib/storage';
import { TONES } from '@/lib/types';

/** Rebuilds the right-click menu from the saved prompts. Calls run one after another, so ids never collide. */
let menuSync = Promise.resolve();
function syncMenus(): Promise<void> {
  menuSync = menuSync
    .then(async () => {
      await browser.contextMenus.removeAll();
      const prompts = (await promptsItem.getValue()).filter((p) => p.places.includes('menu'));
      if (prompts.length) {
        browser.contextMenus.create({ id: 'root', title: 'OpenSide', contexts: ['selection'] });
        for (const p of prompts) {
          browser.contextMenus.create({ id: `prompt:${p.id}`, parentId: 'root', title: p.name, contexts: ['selection'] });
          if (!needsTone(p)) continue;
          for (const tone of TONES) {
            browser.contextMenus.create({ id: `prompt:${p.id}:${tone}`, parentId: `prompt:${p.id}`, title: tone, contexts: ['selection'] });
          }
        }
      }
      browser.contextMenus.create({ id: 'summarize-page', title: 'Summarize this page with OpenSide', contexts: ['page'] });
    })
    .catch(console.error);
  return menuSync;
}

export default defineBackground(() => {
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

  browser.runtime.onInstalled.addListener(() => void syncMenus());
  promptsItem.watch(() => void syncMenus());

  browser.contextMenus.onClicked.addListener((info, tab) => {
    const tabId = tab?.id;
    if (tabId === undefined) return;
    // sidePanel.open() must run inside the user gesture, so call it before any await.
    const opened = browser.sidePanel.open({ tabId });

    void (async () => {
      const id = String(info.menuItemId);
      let prompt: string | undefined;

      if (id.startsWith('prompt:') && info.selectionText) {
        const [, promptId, tone] = id.split(':');
        const p = (await promptsItem.getValue()).find((x) => x.id === promptId);
        const { language } = await settingsItem.getValue();
        if (p) prompt = renderPrompt(p, { text: info.selectionText, language, tone });
      } else if (id === 'summarize-page') {
        const [result] = await browser.scripting.executeScript({
          target: { tabId },
          func: () => ({
            title: document.title,
            url: location.href,
            text: document.body.innerText.slice(0, 30000),
          }),
        });
        const page = result?.result;
        if (page) prompt = summarizePagePrompt(page.title, page.url, page.text);
      }

      await opened;
      if (prompt) await pendingPromptItem.setValue({ prompt, createdAt: Date.now() });
    })().catch(console.error);
  });

  // Content scripts stream replies through this port. See streamRemote in lib/remote.ts.
  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== GENERATE_PORT) return;
    const controller = new AbortController();
    port.onDisconnect.addListener(() => controller.abort());
    const send = (m: PortReply) => {
      if (!controller.signal.aborted) port.postMessage(m);
    };
    port.onMessage.addListener(async ({ messages }: PortRequest) => {
      try {
        const settings = await settingsItem.getValue();
        if (!isConfigured(settings)) throw new Error('Connect your AI first in OpenSide Settings.');
        for await (const text of streamChat({ settings, messages, signal: controller.signal })) send({ type: 'chunk', text });
        send({ type: 'done' });
      } catch (e) {
        send({ type: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    });
  });

  browser.runtime.onMessage.addListener((message, sender, reply) => {
    if (message === OPEN_OPTIONS) void browser.runtime.openOptionsPage();
    const tabId = sender.tab?.id;
    if (message !== SUMMARIZE_VIDEO || tabId === undefined) return;
    // sidePanel.open() must run inside the user gesture, so call it before any await.
    const opened = browser.sidePanel.open({ tabId });
    void (async () => {
      const page = await readTab(tabId, true);
      await opened;
      if (page) await pendingPromptItem.setValue({ prompt: SUMMARIZE_VIDEO_PROMPT, page, createdAt: Date.now() });
    })()
      .catch(console.error)
      .finally(() => reply(null));
    return true; // The button waits for the reply while the transcript loads.
  });
});
