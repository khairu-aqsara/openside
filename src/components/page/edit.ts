/** Where the selected text lives, so a result can replace it later. */
export type EditTarget =
  | { kind: 'field'; el: HTMLInputElement | HTMLTextAreaElement; start: number; end: number }
  | { kind: 'rich'; host: HTMLElement; range: Range };

export interface Picked {
  text: string;
  rect: DOMRect;
  /** Null when the text is read-only page content. */
  target: EditTarget | null;
}

const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel']);

/** The focused element, looking inside open shadow roots. */
function deepActive(): Element | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

function editingHost(el: HTMLElement): HTMLElement {
  while (el.parentElement?.isContentEditable) el = el.parentElement;
  return el;
}

/** Reads the current text selection. Returns null when nothing is selected. */
export function readSelection(): Picked | null {
  const active = deepActive();
  if (active instanceof HTMLTextAreaElement || (active instanceof HTMLInputElement && TEXT_INPUTS.has(active.type))) {
    const start = active.selectionStart ?? 0;
    const end = active.selectionEnd ?? 0;
    const text = active.value.slice(start, end);
    if (!text.trim()) return null;
    const writable = !active.readOnly && !active.disabled;
    return { text, rect: active.getBoundingClientRect(), target: writable ? { kind: 'field', el: active, start, end } : null };
  }
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString();
  if (!text.trim()) return null;
  const range = sel.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  const target: EditTarget | null = el?.isContentEditable ? { kind: 'rich', host: editingHost(el), range: range.cloneRange() } : null;
  return { text, rect: range.getBoundingClientRect(), target };
}

/**
 * Puts text into the edit box: in place of the selection, or after it.
 * execCommand keeps the site's undo history and fires the events that editors listen to.
 */
export function applyText(t: EditTarget, text: string, mode: 'replace' | 'insert'): boolean {
  if (t.kind === 'field') {
    const { el } = t;
    if (!el.isConnected) return false;
    el.focus();
    const from = mode === 'insert' ? t.end : t.start;
    const value = mode === 'insert' ? (el instanceof HTMLInputElement ? ' ' : '\n') + text : text;
    el.setSelectionRange(from, t.end);
    if (!document.execCommand('insertText', false, value)) {
      el.setRangeText(value, from, t.end, 'end');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  }
  if (!t.host.isConnected) return false;
  t.host.focus();
  const range = t.range.cloneRange();
  if (mode === 'insert') range.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  return document.execCommand('insertText', false, mode === 'insert' ? `\n${text}` : text);
}
