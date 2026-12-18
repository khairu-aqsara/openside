import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ExternalLink, Eye, EyeOff, Link2, Loader2, Search, TriangleAlert } from 'lucide-react';
import { Segmented } from '@/components/Segmented';
import { ensureHostAccess, fetchModels, isConfigured } from '@/lib/providers';
import { settingsItem } from '@/lib/storage';
import { LANGUAGES, PRESETS, THEMES, type Settings } from '@/lib/types';
import { useSettings } from '@/lib/useSettings';

type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ok'; text: string } | { kind: 'error'; text: string };

const field =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-mute focus:border-accent/60 focus:ring-4 focus:ring-accent/10';
const sub = 'text-xs font-medium text-mute';
const norm = (url: string) => url.trim().replace(/\/+$/, '');

/** Connection, model, and preferences. Edits save automatically. */
export default function SettingsView() {
  const saved = useSettings();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [savedFlash, setSavedFlash] = useState(false);
  const urlRef = useRef<HTMLInputElement>(null);

  const synced = useRef<Settings | null>(null);

  // Follow changes made elsewhere, such as the model chip, unless an edit here is still waiting to save.
  useEffect(() => {
    if (!saved) return;
    if (!draft || JSON.stringify(draft) === JSON.stringify(synced.current)) setDraft(saved);
    synced.current = saved;
  }, [saved]);

  // Save automatically shortly after the last edit.
  useEffect(() => {
    if (!draft || draft === saved) return;
    const timer = setTimeout(async () => {
      await settingsItem.setValue(draft);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    }, 400);
    return () => clearTimeout(timer);
  }, [draft]);

  if (!draft) return null;
  const update = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch });

  // Models and keys belong to one endpoint, so a new URL clears the old list and selection,
  // keeps the current key for the old URL, and restores the key saved for the new one.
  const setBaseUrl = (baseUrl: string) => {
    if (baseUrl.trim() === draft.baseUrl.trim()) return;
    const keys = { ...draft.keys };
    if (draft.apiKey.trim()) keys[norm(draft.baseUrl)] = draft.apiKey;
    else delete keys[norm(draft.baseUrl)];
    setStatus({ kind: 'idle' });
    setDraft({ ...draft, baseUrl, keys, apiKey: keys[norm(baseUrl)] ?? '', models: [], model: '' });
  };

  const connect = async () => {
    try {
      new URL(draft.baseUrl.trim());
    } catch {
      setStatus({ kind: 'error', text: 'Enter a full URL, for example https://api.openai.com/v1' });
      return;
    }
    setStatus({ kind: 'busy' });
    try {
      await ensureHostAccess(draft.baseUrl);
      const models = await fetchModels(draft);
      if (models.length === 0) throw new Error('The endpoint returned no models.');
      const model = models.includes(draft.model) ? draft.model : models[0]!;
      const next = { ...draft, models, model };
      setDraft(next);
      await settingsItem.setValue(next);
      setStatus({ kind: 'ok', text: `Connected. ${models.length} models available.` });
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  const preset = PRESETS.find((p) => p.baseUrl === norm(draft.baseUrl));
  const urlValid = (() => {
    try {
      return !!new URL(draft.baseUrl.trim());
    } catch {
      return false;
    }
  })();
  const connected = draft.models.length > 0;
  const ready = isConfigured(draft);

  return (
    <div className="space-y-4">
      <StatusCard ready={ready} provider={preset?.label ?? (urlValid ? new URL(draft.baseUrl.trim()).host : '')} model={draft.model} />

      <Step n={1} title="Choose a provider" done={urlValid}>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <ProviderTile key={p.label} label={p.label} color={p.color} active={preset?.label === p.label} onClick={() => setBaseUrl(p.baseUrl)} />
          ))}
        </div>
        <button
          onClick={() => {
            if (preset) setBaseUrl('');
            urlRef.current?.focus();
          }}
          className={`mt-2 flex w-full items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-left text-xs transition ${
            !preset ? 'border-accent/50 bg-accent-soft text-ink' : 'border-line text-mute hover:border-accent/40 hover:text-ink'
          }`}
        >
          <Link2 size={14} /> Other OpenAI-compatible endpoint
        </button>
        <label className="mt-3 block">
          <span className={sub}>Endpoint URL</span>
          <input
            ref={urlRef}
            value={draft.baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.example.com/v1"
            spellCheck={false}
            className={`${field} mt-1.5`}
          />
        </label>
      </Step>

      <Step n={2} title="Add your API key" done={connected}>
        <div className="flex items-center justify-between">
          <span className={sub}>API key</span>
          {preset?.keyUrl && (
            <a
              href={preset.keyUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs font-medium text-accent-strong hover:underline"
            >
              Get a key <ExternalLink size={12} />
            </a>
          )}
        </div>
        <div className="relative mt-1.5">
          <input
            type={showKey ? 'text' : 'password'}
            value={draft.apiKey}
            onChange={(e) => update({ apiKey: e.target.value })}
            placeholder={preset?.label === 'Ollama' ? 'Not needed for Ollama' : 'Paste your key here'}
            autoComplete="off"
            spellCheck={false}
            className={`${field} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            aria-label={showKey ? 'Hide key' : 'Show key'}
            className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-mute hover:text-ink"
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {preset?.label === 'Ollama' && (
          <p className="mt-2 text-xs text-mute">
            Start Ollama with <code className="rounded bg-panel px-1">OLLAMA_ORIGINS=&quot;chrome-extension://*&quot;</code> so it accepts this extension.
          </p>
        )}
        <button
          onClick={connect}
          disabled={status.kind === 'busy' || !draft.baseUrl.trim()}
          className={`mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium transition disabled:bg-panel-hover disabled:text-mute ${
            connected ? 'bg-surface text-ink shadow-sm hover:bg-panel' : 'rubber text-accent-ink'
          }`}
        >
          {status.kind === 'busy' && <Loader2 size={15} className="animate-spin" />}
          {status.kind === 'busy' ? 'Connecting…' : connected ? 'Reconnect' : 'Connect'}
        </button>
        {status.kind === 'ok' && (
          <p className="fade-up mt-2.5 flex items-center gap-1.5 text-sm text-success">
            <Check size={15} /> {status.text}
          </p>
        )}
        {status.kind === 'error' && (
          <p className="fade-up mt-2.5 flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" /> {status.text}
          </p>
        )}
      </Step>

      <Step n={3} title="Pick a model" done={ready}>
        {connected ? (
          <ModelPicker models={draft.models} value={draft.model} onChange={(model) => update({ model })} />
        ) : status.kind === 'error' ? (
          <>
            <p className="text-xs text-mute">This endpoint did not list its models. Type a model id instead.</p>
            <input
              value={draft.model}
              onChange={(e) => update({ model: e.target.value })}
              placeholder="for example gpt-4o-mini"
              spellCheck={false}
              className={`${field} mt-2`}
            />
          </>
        ) : (
          <p className="text-sm text-mute">Connect first. The models of your provider appear here.</p>
        )}
      </Step>

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="text-sm font-semibold">Preferences</h2>
        <div className="mt-3">
          <span className={sub}>Appearance</span>
          <div className="mt-1.5">
            <Segmented value={draft.theme ?? 'Light'} onChange={(theme) => update({ theme })} options={THEMES} />
          </div>
        </div>
        <label className="mt-4 block">
          <span className={sub}>Default translation language</span>
          <span className="relative mt-1.5 block">
            <select
              value={draft.language}
              onChange={(e) => update({ language: e.target.value })}
              className={`${field} cursor-pointer appearance-none pr-10`}
            >
              {!(LANGUAGES as readonly string[]).includes(draft.language) && <option value={draft.language}>{draft.language}</option>}
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-mute" />
          </span>
        </label>
        <label className="mt-4 block">
          <span className={sub}>Instructions for the AI</span>
          <textarea
            rows={3}
            value={draft.systemPrompt}
            onChange={(e) => update({ systemPrompt: e.target.value })}
            placeholder="For example: answer briefly, in plain language"
            className={`${field} mt-1.5 resize-y leading-relaxed`}
          />
        </label>
      </section>

      <p className="flex h-5 items-center justify-center gap-1.5 text-xs text-mute">
        {savedFlash ? (
          <span className="fade-up flex items-center gap-1 text-success">
            <Check size={13} /> Saved
          </span>
        ) : (
          'Changes save automatically. Your key never leaves this browser except to call your provider.'
        )}
      </p>
    </div>
  );
}

function StatusCard({ ready, provider, model }: { ready: boolean; provider: string; model: string }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3.5 ${
        ready ? 'border-success/30 bg-success/10' : 'border-line bg-panel-hover'
      }`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full text-accent-ink ${ready ? 'bg-success' : 'bg-accent'}`}
      >
        {ready ? <Check size={18} strokeWidth={2.6} /> : <span className="text-sm font-semibold">3</span>}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium">{ready ? 'Ready to use' : 'Three quick steps to start'}</p>
        <p className="truncate text-xs text-mute">{ready ? `${provider} · ${model}` : 'Provider, key, then model.'}</p>
      </div>
    </div>
  );
}

function Step(props: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-3 flex items-center gap-2.5 text-sm font-medium">
        <span
          className={`grid size-6 place-items-center rounded-full text-xs ${
            props.done ? 'bg-success text-accent-ink' : 'bg-panel text-mute'
          }`}
        >
          {props.done ? <Check size={13} strokeWidth={3} /> : props.n}
        </span>
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

function ProviderTile(props: { label: string; color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={props.onClick}
      aria-pressed={props.active}
      className={`relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-xs transition ${
        props.active
          ? 'border-accent bg-accent-soft font-medium ring-4 ring-accent/10'
          : 'border-line hover:-translate-y-px hover:border-accent/40 hover:shadow-sm'
      }`}
    >
      <span className="grid size-8 place-items-center rounded-lg text-sm font-bold text-accent-ink" style={{ background: props.color }}>
        {props.label[0]}
      </span>
      <span className="max-w-full text-balance leading-tight">{props.label}</span>
      {props.active && (
        <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-accent text-accent-ink">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/** A searchable list, because some providers offer hundreds of models. */
function ModelPicker(props: { models: string[]; value: string; onChange: (m: string) => void }) {
  const [query, setQuery] = useState('');
  const shown = props.models.filter((m) => m.toLowerCase().includes(query.trim().toLowerCase()));
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {props.models.length > 6 && (
        <label className="flex items-center gap-2 border-b border-line px-3">
          <Search size={14} className="text-mute" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${props.models.length} models`}
            className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-mute"
          />
        </label>
      )}
      <div className="max-h-56 overflow-y-auto p-1">
        {shown.map((m) => {
          const on = m === props.value;
          return (
            <button
              key={m}
              ref={on ? selectedRef : undefined}
              onClick={() => props.onChange(m)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                on ? 'bg-accent-soft font-medium' : 'hover:bg-panel'
              }`}
            >
              <span className="truncate">{m}</span>
              {on && <Check size={15} className="shrink-0 text-accent" />}
            </button>
          );
        })}
        {shown.length === 0 && <p className="px-2.5 py-3 text-sm text-mute">No model matches “{query}”.</p>}
      </div>
    </div>
  );
}
