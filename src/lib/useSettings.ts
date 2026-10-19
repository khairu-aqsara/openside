import { useEffect, useState } from 'react';
import type { WxtStorageItem } from 'wxt/utils/storage';
import { settingsItem } from './storage';
import type { Settings } from './types';

/** Live view of a stored value. Returns null until the first read finishes. */
export function useStored<T>(item: WxtStorageItem<T, Record<string, unknown>>): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let alive = true;
    item.getValue().then((v) => alive && setValue(v));
    const stop = item.watch((v) => setValue(v));
    return () => {
      alive = false;
      stop();
    };
  }, [item]);
  return value;
}

export const useSettings = (): Settings | null => useStored(settingsItem);
