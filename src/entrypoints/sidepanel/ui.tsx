import { Plug } from 'lucide-react';
import { TOOLS, type PageId } from './meta';


const OPEN_SETTINGS = 'openside:settings';

/** Shows the settings page inside the side panel. */
export const openSettings = () => window.dispatchEvent(new Event(OPEN_SETTINGS));

export function onOpenSettings(fn: () => void): () => void {
  window.addEventListener(OPEN_SETTINGS, fn);
  return () => window.removeEventListener(OPEN_SETTINGS, fn);
}

/** An error message. When the fix is in Settings, it links there. */
export function ErrorNote({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const toSettings = text.includes('Settings');
  return (
    <div className="mt-1 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
      <p>{text}</p>
      {(toSettings || onRetry) && (
        <div className="mt-2 flex gap-2">
          {onRetry && (
            <button onClick={onRetry} className="rounded-lg border border-line bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-panel">
              Try again
            </button>
          )}
          {toSettings && (
            <button onClick={openSettings} className="rounded-lg bg-danger px-3 py-1 text-xs font-medium text-white hover:brightness-110">
              Open settings
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ConnectBanner() {
  return (
    <div className="fade-up flex items-center gap-3 rounded-xl border border-line bg-panel-hover p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-white">
        <Plug size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Connect your AI</p>
        <p className="text-xs text-mute">Takes a minute. Your key stays in this browser.</p>
      </div>
      <button
        onClick={openSettings}
        className="shrink-0 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-strong"
      >
        Set up
      </button>
    </div>
  );
}

export function PageHeader(props: { id: PageId; subtitle?: string; right?: React.ReactNode }) {
  const { label, desc, icon: Icon } = TOOLS[props.id]!;
  return (
    <header className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-panel-hover text-accent">
        <Icon size={20} strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="font-serif text-[22px] leading-tight tracking-[-0.3px]">{label}</h1>
        <p className="truncate text-xs text-mute">{props.subtitle ?? desc}</p>
      </div>
      {props.right}
    </header>
  );
}
