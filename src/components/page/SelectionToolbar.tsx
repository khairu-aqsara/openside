import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowUp, Check, ChevronDown, ChevronRight, CircleQuestionMark, Copy, CornerDownLeft, Expand, EyeOff, Languages, Lightbulb, ListCollapse,
  MessageCircle, MoreHorizontal, Palette, PenLine, Power, RefreshCw, Settings2, Shrink, Sparkle, SpellCheck, Square, WandSparkles, X,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Pill } from '@/components/Pill';
import { needsTone, renderPrompt, type Prompt } from '@/lib/prompts';
import { openOptions, streamRemote } from '@/lib/remote';
import { pageToolsItem, promptsItem, settingsItem } from '@/lib/storage';
import { TONES } from '@/lib/types';
import { useStream } from '@/lib/useGenerate';
import { useStored } from '@/lib/useSettings';
import { applyText, readSelection, type Picked } from './edit';
import { Dots, IconBtn, PageError, keepFocus, panel, panelShadow } from './kit';

const INLINE = 5;
const GAP = 8;
const RESULT_W = 380;

/** Icons for the default prompts. A custom prompt gets the sparkle. */
const PROMPT_ICONS: Record<string, LucideIcon> = {
  explain: Lightbulb,
  summarize: ListCollapse,
  translate: Languages,
  answer: CircleQuestionMark,
  improve: WandSparkles,
  grammar: SpellCheck,
  tone: Palette,
  shorter: Shrink,
  longer: Expand,
  continue: PenLine,
};
const iconOf = (p: Prompt) => PROMPT_ICONS[p.id] ?? Sparkle;

/** Prompts without {{tone}} that still get a Tone pill. Their pill adds Natural, which keeps the tone of the text. */
const TONE_PILL = ['improve', 'translate'];
const hasTonePill = (p: Prompt | null): p is Prompt => !!p && TONE_PILL.includes(p.id) && !needsTone(p);
/** Choices for the result card's Tone pill, or null when the card has no pill. */
const toneOptions = (p: Prompt | null): readonly string[] | null =>
  p && needsTone(p) ? TONES : hasTonePill(p) ? ['Natural', ...TONES] : null;

interface Run {
  title: string;
  prompt: Prompt | null;
  tone?: string;
  instruction?: string;
}

/** The toolbar that appears over selected text, and the result card under it. */
export default function SelectionToolbar() {
  const tools = useStored(pageToolsItem);
  const prompts = useStored(promptsItem);
  const settings = useStored(settingsItem);
  const gen = useStream(streamRemote);
  const [picked, setPicked] = useState<(Picked & { pointer: { x: number; y: number } | null }) | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [ask, setAsk] = useState('');
  const [copied, setCopied] = useState(false);
  const [barW, setBarW] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const runRef = useRef(run);
  runRef.current = run;

  const enabled = !!tools?.toolbar && !tools.hiddenSites.includes(location.hostname);

  const close = () => {
    gen.stop();
    setRun(null);
    setPicked(null);
    setMenu(null);
    setAsk('');
  };

  useEffect(() => {
    if (!enabled) return;
    // Ignore events from any OpenSide UI on the page, including the email panel.
    const fromUs = (e: Event) => e.composedPath().some((n) => n instanceof HTMLElement && n.tagName.startsWith('OPENSIDE-'));
    const onUp = (e: MouseEvent | KeyboardEvent) => {
      if (fromUs(e) || runRef.current) return;
      if (e instanceof KeyboardEvent && !e.shiftKey && !(e.key === 'a' && (e.metaKey || e.ctrlKey))) return;
      // Let the browser finish updating the selection first.
      setTimeout(() => {
        const p = readSelection();
        setMenu(null);
        setPicked(p ? { ...p, pointer: e instanceof MouseEvent ? { x: e.clientX, y: e.clientY } : null } : null);
      }, 0);
    };
    const onDown = (e: MouseEvent) => {
      if (fromUs(e)) return;
      if (runRef.current) close();
      else setPicked(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onScroll = () => !runRef.current && setPicked(null);
    document.addEventListener('mouseup', onUp, true);
    document.addEventListener('keyup', onUp, true);
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mouseup', onUp, true);
      document.removeEventListener('keyup', onUp, true);
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [enabled]);

  useLayoutEffect(() => {
    if (barRef.current) setBarW(barRef.current.offsetWidth);
  }, [picked, prompts]);

  if (!enabled || !picked || !prompts) return null;

  const writable = picked.target !== null;
  const started = !!(run?.prompt || run?.instruction);
  const list = prompts.filter((p) => p.places.includes(writable ? 'write' : 'read'));
  const inline = list.slice(0, INLINE);
  const more = list.slice(INLINE);

  // In an edit box the selection has no screen rectangle, so anchor to the pointer.
  const box =
    picked.target?.kind === 'field' && picked.pointer
      ? { left: picked.pointer.x, top: picked.pointer.y - 10, bottom: picked.pointer.y + 10, width: 0 }
      : picked.rect;
  const above = box.top - 36 - GAP >= GAP;
  const barTop = above ? box.top - 36 - GAP : box.bottom + GAP;
  const barLeft = Math.min(Math.max(GAP, box.left + box.width / 2 - barW / 2), innerWidth - barW - GAP);

  const start = (r: Run) => {
    setMenu(null);
    setCopied(false);
    setRun(r);
    const text = picked.text.slice(0, 20000);
    let content = r.prompt
      ? renderPrompt(r.prompt, { text, language: settings?.language ?? 'English', tone: r.tone })
      : `${r.instruction}\n\nText:\n${text}`;
    if (hasTonePill(r.prompt) && r.tone && r.tone !== 'Natural') content = `Use a ${r.tone.toLowerCase()} tone.\n\n${content}`;
    void gen.run([{ role: 'user', content }]);
  };
  const choose = (p: Prompt, tone?: string) => {
    if (needsTone(p) && !tone) setMenu(menu === `tone:${p.id}` ? null : `tone:${p.id}`);
    else start({ title: p.name, prompt: p, tone });
  };
  const submitAsk = () => {
    const instruction = ask.trim();
    if (!instruction) return;
    setAsk('');
    start({ title: instruction, prompt: null, instruction });
  };
  const apply = (mode: 'replace' | 'insert') => {
    if (picked.target && applyText(picked.target, gen.output.trim(), mode)) close();
  };
  const copy = async () => {
    await navigator.clipboard.writeText(gen.output.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  const hideHere = () => {
    if (tools) void pageToolsItem.setValue({ ...tools, hiddenSites: [...tools.hiddenSites, location.hostname] });
    close();
  };

  // Place the result under the toolbar, or above it when the screen has no room below.
  const resultLeft = Math.min(Math.max(GAP, barLeft), innerWidth - RESULT_W - GAP);
  const roomBelow = innerHeight - (barTop + 36 + GAP);
  const resultStyle: React.CSSProperties =
    roomBelow >= 260 || roomBelow >= barTop
      ? { top: barTop + 36 + GAP, left: resultLeft, maxHeight: roomBelow - GAP }
      : { bottom: innerHeight - barTop + GAP, left: resultLeft, maxHeight: barTop - 2 * GAP };

  return (
    <div className="font-sans text-sm text-ink">
      <div
        ref={barRef}
        className={`${panel} fixed z-[2147483647] flex h-9 items-center gap-0.5 rounded-xl px-1`}
        style={{ top: barTop, left: barLeft, ...panelShadow }}
      >
        <MenuButton
          label="OpenSide options"
          tip
          open={menu === 'options'}
          onClick={() => setMenu(menu === 'options' ? null : 'options')}
          trigger={<Logo size={22} />}
        >
          <MenuItem icon={<EyeOff size={14} />} label={`Hide on ${location.hostname}`} onClick={hideHere} />
          <MenuItem
            icon={<Power size={14} />}
            label="Turn off the toolbar"
            onClick={() => {
              if (tools) void pageToolsItem.setValue({ ...tools, toolbar: false });
              close();
            }}
          />
          <MenuItem icon={<Settings2 size={14} />} label="Manage prompts" onClick={openOptions} />
        </MenuButton>
        <span className="mx-0.5 h-4 w-px bg-line" />
        <BarButton
          label="Ask AI"
          icon={MessageCircle}
          onClick={() => {
            setMenu(null);
            setRun({ title: 'Ask AI', prompt: null });
          }}
          active={run?.title === 'Ask AI'}
        />
        {inline.map((p) => {
          const Icon = iconOf(p);
          return needsTone(p) ? (
            <MenuButton
              key={p.id}
              label={p.name}
              tip
              open={menu === `tone:${p.id}`}
              onClick={() => choose(p)}
              trigger={
                <span className="flex items-center gap-px px-1">
                  <Icon size={16} /> <ChevronDown size={10} className="text-mute" />
                </span>
              }
            >
              {TONES.map((t) => <MenuItem key={t} label={t} onClick={() => choose(p, t)} />)}
            </MenuButton>
          ) : (
            <BarButton key={p.id} label={p.name} icon={Icon} onClick={() => choose(p)} active={run?.prompt?.id === p.id} />
          );
        })}
        {more.length > 0 && (
          <MenuButton
            label="More prompts"
            tip
            align="right"
            open={menu === 'more' || !!menu?.startsWith('more:')}
            onClick={() => setMenu(menu === 'more' ? null : 'more')}
            trigger={<MoreHorizontal size={16} className="mx-1 text-mute" />}
          >
            {more.map((p) => {
              const Icon = iconOf(p);
              return needsTone(p) ? (
                <div key={p.id}>
                  <MenuItem
                    label={p.name}
                    icon={<Icon size={14} />}
                    trailing={<ChevronRight size={14} className={menu === `more:${p.id}` ? 'rotate-90 transition-transform' : 'transition-transform'} />}
                    onClick={() => setMenu(menu === `more:${p.id}` ? 'more' : `more:${p.id}`)}
                  />
                  {menu === `more:${p.id}` && (
                    <div className="ml-4 border-l border-line pl-1">
                      {TONES.map((t) => <MenuItem key={t} label={t} onClick={() => choose(p, t)} />)}
                    </div>
                  )}
                </div>
              ) : (
                <MenuItem key={p.id} label={p.name} icon={<Icon size={14} />} onClick={() => choose(p)} />
              );
            })}
          </MenuButton>
        )}
      </div>

      {run && (
        <div className={`${panel} fixed z-[2147483646] flex flex-col overflow-hidden`} style={{ width: RESULT_W, ...resultStyle, ...panelShadow }}>
          <header className="flex shrink-0 items-center gap-2 border-b border-line py-2 pl-3 pr-1.5">
            <Logo size={18} />
            <span className="min-w-0 flex-1 truncate font-medium">{run.title}</span>
            {toneOptions(run.prompt) && (
              <Pill name="Tone" value={run.tone ?? 'Natural'} onChange={(tone) => start({ ...run, tone })} options={toneOptions(run.prompt)!} />
            )}
            <IconBtn label="Close" onClick={close}>
              <X size={15} />
            </IconBtn>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
            <p className="mb-2 line-clamp-2 border-l-2 border-line pl-2 text-xs text-mute">{picked.text}</p>
            {started ? (
              <>
                {gen.output && <p className="whitespace-pre-wrap leading-relaxed">{gen.output}</p>}
                {gen.busy && !gen.output && <Dots />}
                {gen.error && <PageError text={gen.error} />}
              </>
            ) : (
              <p className="text-xs text-mute">Type what the AI should do with the selected text.</p>
            )}
          </div>
          {started && (gen.busy || gen.output) && (
            <div className="flex shrink-0 items-center gap-1 px-3 pb-2">
              {gen.busy ? (
                <button onClick={gen.stop} className="flex items-center gap-1 rounded-full bg-panel px-2.5 py-1 text-xs hover:bg-panel-hover">
                  <Square size={10} fill="currentColor" /> Stop
                </button>
              ) : (
                <>
                  {writable && (
                    <>
                      <button
                        onMouseDown={keepFocus}
                        onClick={() => apply('replace')}
                        className="rounded-lg bg-accent px-3 py-1 text-xs font-medium text-white hover:bg-accent-strong"
                      >
                        Replace
                      </button>
                      <button
                        onMouseDown={keepFocus}
                        onClick={() => apply('insert')}
                        className="flex items-center gap-1 rounded-full bg-panel px-2.5 py-1 text-xs hover:bg-panel-hover"
                      >
                        <CornerDownLeft size={12} /> Insert below
                      </button>
                    </>
                  )}
                  <span className="flex-1" />
                  <IconBtn label={copied ? 'Copied' : 'Copy'} onClick={copy}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </IconBtn>
                  <IconBtn label="Try again" onClick={() => start(run)}>
                    <RefreshCw size={14} />
                  </IconBtn>
                </>
              )}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAsk();
            }}
            className="flex shrink-0 items-center gap-2 border-t border-line px-3 py-2"
          >
            <input
              autoFocus={!started}
              value={ask}
              onChange={(e) => setAsk(e.target.value)}
              placeholder={writable ? 'Tell the AI how to change this text' : 'Ask about the selected text'}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mute"
            />
            <button
              type="submit"
              disabled={!ask.trim()}
              aria-label="Send"
              className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong disabled:bg-panel-hover disabled:text-mute"
            >
              <ArrowUp size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** A small label under a toolbar button, shown on hover. Native title tooltips appear late and look out of place. */
function Tip({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] font-medium text-surface opacity-0 transition-opacity delay-0 group-hover:opacity-100 group-hover:delay-200">
      {label}
    </span>
  );
}

function BarButton(props: { label: string; icon: LucideIcon; onClick: () => void; active?: boolean }) {
  const Icon = props.icon;
  return (
    <button
      aria-label={props.label}
      onMouseDown={keepFocus}
      onClick={props.onClick}
      className={`group relative grid size-7 place-items-center rounded-lg transition-colors hover:bg-panel ${props.active ? 'bg-accent-soft text-accent-strong' : ''}`}
    >
      <Icon size={16} />
      <Tip label={props.label} />
    </button>
  );
}

function MenuButton(props: {
  label: string;
  open: boolean;
  onClick: () => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  tip?: boolean;
}) {
  return (
    <div className="relative">
      <button
        aria-label={props.label}
        aria-expanded={props.open}
        onMouseDown={keepFocus}
        onClick={props.onClick}
        className={`group relative flex h-7 items-center whitespace-nowrap rounded-lg px-0.5 text-[13px] transition-colors hover:bg-panel ${props.open ? 'bg-panel' : ''}`}
      >
        {props.trigger}
        {props.tip && !props.open && <Tip label={props.label} />}
      </button>
      {props.open && (
        <div className={`${panel} absolute top-full mt-1.5 max-h-80 w-52 overflow-y-auto p-1 ${props.align === 'right' ? 'right-0' : 'left-0'}`} style={panelShadow}>
          {props.children}
        </div>
      )}
    </div>
  );
}

function MenuItem(props: { label: string; onClick: () => void; icon?: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <button
      onMouseDown={keepFocus}
      onClick={props.onClick}
      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-panel"
    >
      {props.icon && <span className="text-mute">{props.icon}</span>}
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.trailing && <span className="text-mute">{props.trailing}</span>}
    </button>
  );
}
