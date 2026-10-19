import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, Check, Copy, RefreshCw, Square, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Pill } from '@/components/Pill';
import {
  EMAIL_LENGTHS, EMAIL_ROLES, EMAIL_TONES, draftPrompt, ideasPrompt, insertReply, mailSite, parseIdeas, type ReplyIdeas,
} from '@/lib/mail';
import { streamRemote } from '@/lib/remote';
import { emailVoiceItem, pageToolsItem, settingsItem } from '@/lib/storage';
import type { EmailVoice } from '@/lib/types';
import { useStream } from '@/lib/useGenerate';
import { useStored } from '@/lib/useSettings';
import { Dots, IconBtn, PageError, panel, panelShadow } from './kit';

const site = mailSite();
const label = 'text-[11px] font-semibold uppercase tracking-wide text-mute';

/** The AI Reply button on an open email, and the panel that drafts the reply. */
export default function EmailReply() {
  const tools = useStored(pageToolsItem);
  const voice = useStored(emailVoiceItem);
  const settings = useStored(settingsItem);
  const draft = useStream(streamRemote);
  const [hasThread, setHasThread] = useState(false);
  const [open, setOpen] = useState(false);
  const [thread, setThread] = useState('');
  const [ideas, setIdeas] = useState<ReplyIdeas | null>(null);
  const [ideasError, setIdeasError] = useState('');
  const [stage, setStage] = useState<'ideas' | 'draft'>('ideas');
  const [direction, setDirection] = useState('');
  const [input, setInput] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ideasAbort = useRef<AbortController | null>(null);

  // Gmail and Outlook are single-page apps, so check for an open email from time to time.
  useEffect(() => {
    if (!tools?.emailReply) return;
    const check = () => setHasThread(site.thread() !== null);
    check();
    const timer = setInterval(check, 1500);
    return () => clearInterval(timer);
  }, [tools?.emailReply]);

  if (!tools?.emailReply || !voice) return null;

  const loadIdeas = async (text: string) => {
    ideasAbort.current?.abort();
    const controller = new AbortController();
    ideasAbort.current = controller;
    setIdeas(null);
    setIdeasError('');
    let raw = '';
    try {
      for await (const chunk of streamRemote([{ role: 'user', content: ideasPrompt(text, settings?.language ?? 'English') }], controller.signal)) {
        raw += chunk;
      }
      const parsed = parseIdeas(raw);
      if (parsed) setIdeas(parsed);
      else setIdeasError('Could not read reply ideas. Type what your reply should say below.');
    } catch (e) {
      if (!controller.signal.aborted) setIdeasError(e instanceof Error ? e.message : String(e));
    }
  };

  const openPanel = () => {
    const text = site.thread();
    if (!text) return;
    setOpen(true);
    setStage('ideas');
    setNote('');
    // Read the email again only when it changed, so reopening keeps the ideas.
    if (text !== thread) {
      setThread(text);
      void loadIdeas(text);
    }
  };
  const closePanel = () => {
    ideasAbort.current?.abort();
    draft.stop();
    setOpen(false);
  };

  const write = (dir: string, v: EmailVoice = voice) => {
    setDirection(dir);
    setStage('draft');
    setNote('');
    setCopied(false);
    void draft.run([{ role: 'user', content: draftPrompt(thread, dir, v) }]);
  };
  const setVoice = (patch: Partial<EmailVoice>) => {
    const next = { ...voice, ...patch };
    void emailVoiceItem.setValue(next);
    if (stage === 'draft' && !draft.busy) write(direction, next);
  };
  const insert = async () => {
    const text = draft.output.trim();
    if (await insertReply(site, text)) return closePanel();
    await navigator.clipboard.writeText(text);
    setNote('No reply box found. The draft is copied: open a reply and paste it.');
  };
  const copy = async () => {
    await navigator.clipboard.writeText(draft.output.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  // Drag the panel by its header.
  const startDrag = (e: React.PointerEvent) => {
    const from = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    const move = (ev: PointerEvent) => setPos({ x: ev.clientX - from.x, y: ev.clientY - from.y });
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const voicePills = (
    <div className="flex flex-wrap gap-1.5">
      <Pill name="Tone" value={voice.tone} options={EMAIL_TONES} onChange={(tone) => setVoice({ tone })} />
      <Pill name="Length" value={voice.length} options={EMAIL_LENGTHS} onChange={(length) => setVoice({ length })} />
      <Pill name="I am a" value={voice.role} options={EMAIL_ROLES} onChange={(role) => setVoice({ role })} />
    </div>
  );

  return (
    <div className="font-sans text-sm text-ink">
      {hasThread && !open && (
        <button
          onClick={openPanel}
          className="os-pop fixed bottom-24 right-6 z-[2147483646] flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium transition-transform hover:-translate-y-px"
          style={panelShadow}
        >
          <Logo size={24} /> AI Reply
        </button>
      )}

      {open && (
        <div
          className={`${panel} fixed right-6 top-20 z-[2147483647] flex max-h-[calc(100vh-112px)] w-[400px] flex-col overflow-hidden`}
          // `translate`, not `transform`: the os-pop animation fills `transform: none`, which beats inline styles.
          style={{ translate: `${pos.x}px ${pos.y}px`, ...panelShadow }}
        >
          <header onPointerDown={startDrag} className="flex shrink-0 cursor-move select-none items-center gap-2.5 border-b border-line py-2.5 pl-4 pr-2">
            <Logo size={22} />
            <span className="flex-1 text-[15px] font-semibold">AI Reply</span>
            <IconBtn label="Close" onClick={closePanel}>
              <X size={16} />
            </IconBtn>
          </header>

          {stage === 'ideas' ? (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <section className="rounded-xl bg-panel p-3">
                <p className={label}>Sender’s intent</p>
                {ideas ? (
                  <p className="mt-1 leading-relaxed">{ideas.intent || 'Not clear from the email.'}</p>
                ) : ideasError ? null : (
                  <p className="mt-1 flex items-center gap-2 text-mute">
                    <Dots /> Reading the email
                  </p>
                )}
              </section>
              {ideasError && <PageError text={ideasError} />}

              <section>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-semibold">Reply ideas</p>
                </div>
                <div className="mt-2">{voicePills}</div>
                <div className="mt-3 space-y-1.5">
                  {ideas?.ideas.map((idea) => (
                    <button
                      key={idea}
                      onClick={() => write(idea)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-left transition-colors hover:border-accent/40 hover:bg-accent-soft"
                    >
                      {idea}
                    </button>
                  ))}
                  {!ideas && !ideasError && [0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded-xl bg-panel" />)}
                </div>
              </section>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (input.trim()) write(input.trim());
                }}
                className="flex items-end gap-2 rounded-xl border border-line p-2 focus-within:border-accent/60"
              >
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (input.trim()) write(input.trim());
                    }
                  }}
                  placeholder="Tell OpenSide how you want to reply…"
                  className="min-w-0 flex-1 resize-none bg-transparent px-1 text-sm outline-none placeholder:text-mute"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Write reply"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong disabled:bg-panel-hover disabled:text-mute"
                >
                  <ArrowUp size={15} />
                </button>
              </form>
              <button onClick={() => write('')} className="text-xs text-accent-strong hover:underline">
                Just write a good reply
              </button>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <div className="flex items-center gap-1">
                <IconBtn label="Back to ideas" onClick={() => (draft.stop(), setStage('ideas'))}>
                  <ArrowLeft size={15} />
                </IconBtn>
                <p className="text-[15px] font-semibold">Reply draft</p>
              </div>
              {direction && <p className="line-clamp-2 border-l-2 border-line pl-2 text-xs text-mute">{direction}</p>}
              {voicePills}
              <div className="min-h-24 rounded-xl border border-line p-3">
                {draft.output && <p className="whitespace-pre-wrap leading-relaxed">{draft.output}</p>}
                {draft.busy && !draft.output && <Dots />}
                {draft.error && <PageError text={draft.error} />}
              </div>
              {note && <p className="rounded-xl bg-accent-soft px-3 py-2 text-xs">{note}</p>}
              <div className="flex items-center gap-1.5">
                {draft.busy ? (
                  <button onClick={draft.stop} className="flex items-center gap-1 rounded-full bg-panel px-3 py-1.5 text-xs hover:bg-panel-hover">
                    <Square size={10} fill="currentColor" /> Stop
                  </button>
                ) : (
                  <>
                    <button
                      disabled={!draft.output}
                      onClick={insert}
                      className="rounded-lg bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-strong disabled:bg-panel-hover disabled:text-mute"
                    >
                      Insert
                    </button>
                    <span className="flex-1" />
                    <IconBtn label={copied ? 'Copied' : 'Copy'} onClick={copy}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </IconBtn>
                    <IconBtn label="Try again" onClick={() => write(direction)}>
                      <RefreshCw size={14} />
                    </IconBtn>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
