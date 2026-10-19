import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { SUMMARIZE_VIDEO } from '@/lib/remote';

/** The Summarize video button under a YouTube video title. The summary appears in the side panel. */
export default function VideoButton() {
  const [busy, setBusy] = useState(false);

  const summarize = async () => {
    setBusy(true);
    try {
      await browser.runtime.sendMessage(SUMMARIZE_VIDEO);
    } catch {
      // OpenSide was reloaded: this page keeps an old content script until it reloads.
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={summarize}
      disabled={busy}
      className="mt-2 flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3.5 font-sans text-[13px] font-medium text-ink transition-colors hover:bg-panel disabled:cursor-wait"
    >
      {busy ? (
        <span className="grid size-[22px] place-items-center text-accent"><Loader2 size={16} className="animate-spin" /></span>
      ) : (
        <Logo size={22} />
      )}
      {busy ? 'Reading the transcript' : 'Summarize video'}
    </button>
  );
}
