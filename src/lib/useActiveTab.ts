import { useEffect, useState } from 'react';
import { readTab } from './page';

/** The tab next to the side panel. `readable` is false when Chrome blocks OpenSide from the page. */
export interface ActiveTab {
  id: number;
  title: string;
  readable: boolean;
  /** A YouTube video page. */
  video: boolean;
}

/** Follows the active tab of the side panel's window. */
export function useActiveTab(): ActiveTab | null {
  const [tab, setTab] = useState<ActiveTab | null>(null);

  useEffect(() => {
    let windowId: number | undefined;
    let run = 0;
    const refresh = async () => {
      const mine = ++run;
      try {
        windowId ??= (await browser.windows.getCurrent()).id;
        const [t] = await browser.tabs.query({ active: true, windowId });
        if (t?.id === undefined) return;
        const page = await readTab(t.id, false);
        if (mine === run)
          setTab({ id: t.id, title: page?.title || t.title || 'This page', readable: page !== null, video: !!page?.video });
      } catch {
        if (mine === run) setTab(null);
      }
    };
    const onActivated = (info: { windowId: number }) => info.windowId === windowId && void refresh();
    const onUpdated = (_id: number, change: { status?: string; title?: string }, t: { active: boolean; windowId: number }) =>
      t.active && t.windowId === windowId && (change.status === 'complete' || change.title) && void refresh();

    void refresh();
    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    return () => {
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
    };
  }, []);

  return tab;
}
