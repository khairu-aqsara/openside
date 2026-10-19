import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ImageUp, RefreshCw, Sparkles, Square, X } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import { Pill } from '@/components/Pill';
import { Segmented } from '@/components/Segmented';
import { imageToDataUrl } from '@/lib/attachments';
import { isConfigured, type ChatTurn } from '@/lib/providers';
import { LANGUAGES, TONES, type Settings } from '@/lib/types';
import { useGenerate, type Generator } from '@/lib/useGenerate';
import { ModelChip, TypingDots } from './App';
import type { ToolId } from './meta';
import { ConnectBanner, ErrorNote, PageHeader } from './ui';

const user = (content: ChatTurn['content']): ChatTurn[] => [{ role: 'user', content }];
const label = 'text-[11px] font-semibold uppercase tracking-wide text-mute';

function ToolPage(props: { id: ToolId; settings: Settings; children: React.ReactNode }) {
  const ready = isConfigured(props.settings);
  return (
    <div className="flex h-screen min-w-0 flex-1 flex-col">
      <PageHeader id={props.id} right={ready ? <ModelChip settings={props.settings} className="max-w-[46%] shrink-0" /> : undefined} />
      <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-6">
        {!ready && <ConnectBanner />}
        {props.children}
      </div>
    </div>
  );
}


function RunButton(props: { gen: Generator; settings: Settings; disabled?: boolean; label: string; onRun: () => void }) {
  if (props.gen.busy) {
    return (
      <button
        onClick={props.gen.stop}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-surface transition-transform active:scale-95"
      >
        <Square size={11} fill="currentColor" /> Stop
      </button>
    );
  }
  return (
    <button
      onClick={props.onRun}
      disabled={!isConfigured(props.settings) || props.disabled}
      title="Cmd or Ctrl + Enter"
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white transition hover:bg-accent-strong active:scale-95 disabled:bg-panel-hover disabled:text-mute"
    >
      <Sparkles size={14} /> {props.label}
    </button>
  );
}

interface RunProps {
  gen: Generator;
  settings: Settings;
  label: string;
  disabled?: boolean;
  onRun: () => void;
}

/** The main input: a card with an auto-growing text box, option pills, and the run button. */
function InputCard(props: {
  title?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  rows?: number;
  pills?: React.ReactNode;
  run?: RunProps;
}) {
  const { value, run } = props;
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    // A tab that is hidden measures 0, so keep the default row height until it is shown and edited.
    el.style.height = el.scrollHeight ? `${Math.min(el.scrollHeight, 260)}px` : '';
  }, [value]);

  const canRun = !!run && isConfigured(run.settings) && !run.disabled && !run.gen.busy;

  return (
    <div className="rounded-2xl border border-line bg-surface shadow-sm transition focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10">
      {(props.title || value) && (
        <div className="flex h-8 items-end justify-between gap-2 px-3.5">
          <p className={label}>{props.title}</p>
          {value && (
            <button
              onClick={() => props.onChange('')}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-mute transition-colors hover:bg-panel hover:text-ink"
            >
              <X size={12} /> Clear
            </button>
          )}
        </div>
      )}
      <textarea
        ref={ref}
        value={value}
        rows={props.rows ?? 4}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canRun) {
            e.preventDefault();
            run.onRun();
          }
        }}
        className="block w-full resize-none bg-transparent px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-mute"
      />
      {(props.pills || run) && (
        <div className="flex items-end justify-between gap-2 px-2.5 pb-2.5">
          <div className="flex flex-wrap gap-1.5">{props.pills}</div>
          {run && <RunButton {...run} />}
        </div>
      )}
    </div>
  );
}

function Examples({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  return (
    <div className="fade-up pt-1">
      <p className={`${label} mb-2`}>Try an example</p>
      <div className="flex flex-col gap-1.5">
        {items.map((text) => (
          <button
            key={text}
            onClick={() => onPick(text)}
            className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-left text-[13px] shadow-sm transition hover:-translate-y-px hover:border-accent/40 hover:shadow-md"
          >
            <Sparkles size={13} className="shrink-0 text-accent" />
            <span className="line-clamp-2 whitespace-pre-line">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const isEmpty = (gen: Generator, value: string) => !gen.output && !gen.busy && !gen.error && !value.trim();

function Result({ gen, onRetry }: { gen: Generator; onRetry: () => void }) {
  const [copied, setCopied] = useState(false);
  if (!gen.output && !gen.busy && !gen.error) return null;
  const copy = async () => {
    await navigator.clipboard.writeText(gen.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  const done = !gen.busy && !!gen.output;
  const action = 'grid size-7 place-items-center rounded-lg hover:bg-panel-hover hover:text-ink';
  return (
    <section className="fade-up overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2 text-xs text-mute">
        <span className={`size-1.5 rounded-full ${gen.busy ? 'animate-pulse bg-accent' : gen.error ? 'bg-danger' : 'bg-success'}`} />
        {gen.busy ? 'Generating…' : gen.error ? 'Something went wrong' : 'Result'}
        {done && (
          <div className="ml-auto flex gap-0.5">
            <button onClick={copy} title="Copy" className={action}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <button onClick={onRetry} title="Try again" className={action}>
              <RefreshCw size={14} />
            </button>
          </div>
        )}
      </div>
      <div className="px-3.5 py-3">
        {gen.output ? (
          <Markdown>{gen.output}</Markdown>
        ) : gen.busy ? (
          <TypingDots />
        ) : null}
        {gen.error && <ErrorNote text={gen.error} onRetry={onRetry} />}
      </div>
    </section>
  );
}

const FORMATS = ['Email', 'Message', 'Blog post', 'Social post', 'Essay', 'Cover letter'] as const;
const LENGTHS = ['Short', 'Medium', 'Long'] as const;
/** Reply examples: the message received, mapped to the points of the reply. */
const REPLY_EXAMPLES: Record<string, string> = {
  'Hi, can we move tomorrow’s call to Friday? Something came up.': 'Friday works, suggest 2 pm',
  'Thanks for applying. Are you available for an interview next week?': 'Yes, Tuesday or Wednesday morning',
};

export function WriteTab({ settings }: { settings: Settings }) {
  const gen = useGenerate(settings);
  const [mode, setMode] = useState<'Compose' | 'Reply'>('Compose');
  const [format, setFormat] = useState<string>(FORMATS[0]);
  const [tone, setTone] = useState<string>(TONES[0]);
  const [length, setLength] = useState<string>(LENGTHS[1]);
  const [brief, setBrief] = useState('');
  const [original, setOriginal] = useState('');

  const run = () =>
    gen.run(
      user(
        mode === 'Compose'
          ? `Write a ${length.toLowerCase()} ${format.toLowerCase()} in a ${tone.toLowerCase()} tone about the topic below. Return only the finished text.\n\n${brief}`
          : `Write a ${length.toLowerCase()} reply in a ${tone.toLowerCase()} tone to the message below. Cover my points. Return only the reply.\n\nMessage:\n${original}\n\nMy points:\n${brief}`,
      ),
    );

  return (
    <ToolPage id="write" settings={settings}>
      <Segmented value={mode} onChange={setMode} options={['Compose', 'Reply'] as const} />
      {mode === 'Reply' && (
        <InputCard title="Message you received" value={original} onChange={setOriginal} placeholder="Paste the message here" rows={3} />
      )}
      <InputCard
        title={mode === 'Compose' ? 'What should it say?' : 'Your reply should…'}
        value={brief}
        onChange={setBrief}
        placeholder="A few words or bullet points are enough"
        pills={
          <>
            {mode === 'Compose' && <Pill hideName name="Format" value={format} onChange={setFormat} options={FORMATS} />}
            <Pill hideName name="Tone" value={tone} onChange={setTone} options={TONES} />
            <Pill hideName name="Length" value={length} onChange={setLength} options={LENGTHS} />
          </>
        }
        run={{ gen, settings, label: 'Write', disabled: !brief.trim(), onRun: run }}
      />
      {isEmpty(gen, brief) && mode === 'Compose' && (
        <Examples
          items={['Thank the team for shipping the launch on time', 'Ask my landlord to fix the heating this week', 'Announce our new product update to customers']}
          onPick={setBrief}
        />
      )}
      {isEmpty(gen, brief) && mode === 'Reply' && !original.trim() && (
        <Examples
          items={Object.keys(REPLY_EXAMPLES)}
          onPick={(text) => {
            setOriginal(text);
            setBrief(REPLY_EXAMPLES[text]!);
          }}
        />
      )}
      <Result gen={gen} onRetry={run} />
    </ToolPage>
  );
}

export function TranslateTab({ settings }: { settings: Settings }) {
  const gen = useGenerate(settings);
  const [lang, setLang] = useState(settings.language || 'English');
  const [text, setText] = useState('');
  const [tone, setTone] = useState('Natural');
  const options = (LANGUAGES as readonly string[]).includes(lang) ? LANGUAGES : [lang, ...LANGUAGES];
  // Natural keeps the tone of the source text.
  const toneRule = tone === 'Natural' ? 'Keep the tone of the original.' : `Use a ${tone.toLowerCase()} tone.`;
  const run = () => gen.run(user(`Translate the following text into ${lang}. ${toneRule} Return only the translation.\n\n${text}`));

  return (
    <ToolPage id="translate" settings={settings}>
      <InputCard
        title="Text"
        value={text}
        onChange={setText}
        placeholder="Type or paste the text to translate"
        rows={5}
        pills={
          <>
            <Pill name="To" value={lang} onChange={setLang} options={options} />
            <Pill name="Tone" value={tone} onChange={setTone} options={['Natural', ...TONES]} />
          </>
        }
        run={{ gen, settings, label: 'Translate', disabled: !text.trim(), onRun: run }}
      />
      {isEmpty(gen, text) && (
        <Examples items={['Good morning, how are you today?', 'Where is the nearest train station?', 'Could we move the meeting to Thursday afternoon?']} onPick={setText} />
      )}
      <Result gen={gen} onRetry={run} />
    </ToolPage>
  );
}

export function GrammarTab({ settings }: { settings: Settings }) {
  const gen = useGenerate(settings);
  const [text, setText] = useState('');
  const run = () =>
    gen.run(
      user(
        `Correct the spelling and grammar of the text below. Keep the language, meaning, and tone. Reply with the corrected text first. Then add a "Changes" heading with a short bullet list of what you fixed. If nothing needs fixing, say so.\n\n${text}`,
      ),
    );

  return (
    <ToolPage id="grammar" settings={settings}>
      <InputCard
        title="Your text"
        value={text}
        onChange={setText}
        placeholder="Paste or type the text to check"
        rows={6}
        run={{ gen, settings, label: 'Check', disabled: !text.trim(), onRun: run }}
      />
      {isEmpty(gen, text) && (
        <Examples items={['Me and him goes to school yesterday and we was late.', 'Their going to announce the results tomorow, I think.']} onPick={setText} />
      )}
      <Result gen={gen} onRetry={run} />
    </ToolPage>
  );
}

export function OcrTab({ settings, active }: { settings: Settings; active: boolean }) {
  const gen = useGenerate(settings);
  const [image, setImage] = useState('');
  const [over, setOver] = useState(false);
  const [loadError, setLoadError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async (file: Blob) => {
    try {
      setLoadError('');
      setImage(await imageToDataUrl(file));
    } catch {
      setLoadError('Could not read that image.');
    }
  };

  useEffect(() => {
    if (!active) return undefined;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) void load(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [active]);

  const run = () =>
    gen.run(
      user([
        { type: 'text', text: 'Extract all text from this image. Return only the text and keep its line breaks and structure.' },
        { type: 'image_url', image_url: { url: image } },
      ]),
    );

  return (
    <ToolPage id="ocr" settings={settings}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void load(file);
          e.target.value = '';
        }}
      />
      {image ? (
        <div className="fade-up rounded-2xl border border-line bg-surface p-2 shadow-sm">
          <div className="relative overflow-hidden rounded-xl bg-panel">
            <img src={image} alt="Selected" className="mx-auto max-h-72 object-contain" />
            <button
              onClick={() => setImage('')}
              title="Remove image"
              className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-surface/90 text-mute shadow-sm backdrop-blur hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5 pt-2.5">
            <span className="text-xs text-mute">The model must accept images</span>
            <RunButton gen={gen} settings={settings} label="Extract text" onRun={run} />
          </div>
        </div>
      ) : (
        <button
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const file = e.dataTransfer.files[0];
            if (file?.type.startsWith('image/')) void load(file);
          }}
          className={`flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-14 text-center transition ${
            over ? 'border-accent bg-accent-soft' : 'border-line bg-panel/50 hover:border-accent/50 hover:bg-accent-soft/50'
          }`}
        >
          <span className="grid size-12 place-items-center rounded-xl bg-panel-hover text-accent">
            <ImageUp size={22} />
          </span>
          <span>
            <span className="block text-sm font-medium">Drop an image here</span>
            <span className="mt-0.5 block text-xs text-mute">or click to browse, or paste with Cmd or Ctrl + V</span>
          </span>
        </button>
      )}
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <Result gen={gen} onRetry={run} />
    </ToolPage>
  );
}
