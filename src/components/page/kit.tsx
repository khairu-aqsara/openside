import { createRoot, type Root } from 'react-dom/client';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { TriangleAlert } from 'lucide-react';
import { openOptions } from '@/lib/remote';
import { followTheme } from '@/lib/theme';

/**
 * Mounts a React tree in a shadow root on the page, so page styles and ours do not mix. Name it openside-*.
 * `css` is bundled with `?inline`: fetching a stylesheet from the extension at run time is blocked on some sites, such as YouTube.
 * Without `anchor`, the UI sits at the end of <html>. With `anchor`, it goes inside that element and follows it as the page adds or removes it.
 */
export async function mountPageUi(ctx: ContentScriptContext, name: `openside-${string}`, css: string, node: React.ReactNode, anchor?: string) {
  const ui = await createShadowRootUi<Root>(ctx, {
    name,
    css,
    position: 'inline',
    anchor: anchor ?? 'html',
    onMount(container) {
      const root = createRoot(container);
      root.render(node);
      return root;
    },
    onRemove: (root) => root?.unmount(),
  });
  ctx.onInvalidated(followTheme(ui.shadowHost));
  if (anchor) ui.autoMount();
  else ui.mount();
}

/** Stops a click from moving focus, so the page keeps its selection. */
export const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export const panel = 'os-pop rounded-2xl border border-line bg-surface font-sans text-sm text-ink';
export const panelShadow = { boxShadow: '0 12px 40px -8px rgb(0 0 0 / 0.25), 0 2px 6px rgb(0 0 0 / 0.08)' };

export function IconBtn(props: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      title={props.label}
      aria-label={props.label}
      onMouseDown={keepFocus}
      onClick={props.onClick}
      className={`grid size-7 shrink-0 place-items-center rounded-lg text-mute transition-colors hover:bg-panel hover:text-ink ${props.className ?? ''}`}
    >
      {props.children}
    </button>
  );
}

export function Dots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Writing">
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1.5 animate-pulse rounded-full bg-mute" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}

/** An error line. A setup problem links to the settings page. */
export function PageError({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-xs text-danger">
      <TriangleAlert size={14} className="mt-px shrink-0" />
      <div className="min-w-0">
        <p>{text}</p>
        {text.includes('Settings') && (
          <button onClick={openOptions} className="mt-1.5 rounded-lg bg-danger px-2.5 py-1 font-medium text-accent-ink hover:brightness-110">
            Open settings
          </button>
        )}
      </div>
    </div>
  );
}
