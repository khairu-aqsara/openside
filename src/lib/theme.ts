import { settingsItem } from './storage';
import type { Theme } from './types';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

/** Keeps data-theme on the element in sync with the theme setting. theme.css reads the attribute. */
export function followTheme(el: HTMLElement): () => void {
  let theme: Theme = 'Light';
  const apply = () => {
    const dark = theme === 'Dark' || (theme === 'System' && darkQuery().matches);
    el.dataset.theme = dark ? 'dark' : 'light';
  };
  const set = (t: Theme | undefined) => {
    theme = t ?? 'Light';
    apply();
  };
  apply();
  void settingsItem.getValue().then((s) => set(s.theme));
  const stop = settingsItem.watch((s) => set(s.theme));
  const media = darkQuery();
  media.addEventListener('change', apply);
  return () => {
    stop();
    media.removeEventListener('change', apply);
  };
}
