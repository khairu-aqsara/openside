import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { DEFAULT_PROMPTS, PLACE_LABELS, type Prompt, type PromptPlace } from '@/lib/prompts';
import { pageToolsItem, promptsItem } from '@/lib/storage';
import type { PageTools } from '@/lib/types';
import { useStored } from '@/lib/useSettings';

const field =
  'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none transition placeholder:text-mute focus:border-accent/60 focus:ring-4 focus:ring-accent/10';
const card = 'rounded-2xl border border-line bg-surface p-4 shadow-sm';
const PLACES = Object.keys(PLACE_LABELS) as PromptPlace[];

/** The page tools switches and the prompt list. Every change saves at once. */
export default function PromptsView() {
  const prompts = useStored(promptsItem);
  const tools = useStored(pageToolsItem);
  const [editing, setEditing] = useState<string | null>(null);

  if (!prompts || !tools) return null;
  const save = (next: Prompt[]) => void promptsItem.setValue(next);
  const setTools = (patch: Partial<PageTools>) => void pageToolsItem.setValue({ ...tools, ...patch });

  const move = (i: number, by: number) => {
    const next = [...prompts];
    const [p] = next.splice(i, 1);
    next.splice(i + by, 0, p!);
    save(next);
  };
  const togglePlace = (p: Prompt, place: PromptPlace) =>
    save(prompts.map((x) => (x.id !== p.id ? x : { ...x, places: x.places.includes(place) ? x.places.filter((y) => y !== place) : [...x.places, place] })));
  // A new prompt goes first, so the user sees it after saving.
  const upsert = (p: Prompt) => {
    save(prompts.some((x) => x.id === p.id) ? prompts.map((x) => (x.id === p.id ? p : x)) : [p, ...prompts]);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-sm font-semibold">On web pages</h2>
        <Toggle
          title="Selection toolbar"
          desc="Select text on any page to run your Reading or Writing prompts."
          on={tools.toolbar}
          onChange={(toolbar) => setTools({ toolbar })}
        />
        <Toggle
          title="AI Reply in Gmail and Outlook"
          desc="Adds an AI Reply button to the email you read."
          on={tools.emailReply}
          onChange={(emailReply) => setTools({ emailReply })}
        />
        {tools.hiddenSites.length > 0 && (
          <div className="mt-3">
            <p className="text-xs text-mute">Toolbar hidden on</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {tools.hiddenSites.map((site) => (
                <span key={site} className="flex items-center gap-1 rounded-full bg-panel py-1 pl-2.5 pr-1 text-xs">
                  {site}
                  <button
                    aria-label={`Show the toolbar on ${site}`}
                    onClick={() => setTools({ hiddenSites: tools.hiddenSites.filter((s) => s !== site) })}
                    className="grid size-4 place-items-center rounded-full text-mute hover:bg-panel-hover hover:text-ink"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className={card}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Prompts</h2>
          <button
            onClick={() => setEditing('new')}
            className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-strong"
          >
            <Plus size={13} /> Add prompt
          </button>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-mute">
          Pick where each prompt shows. <b className="font-medium text-ink">Reading</b> runs on text you select on a page.{' '}
          <b className="font-medium text-ink">Writing</b> runs on text you select in an edit box and can replace it.
        </p>

        {editing === 'new' && (
          <PromptForm
            initial={{ id: `custom-${Date.now().toString(36)}`, name: '', template: '', places: ['menu', 'read'] }}
            onSave={upsert}
            onCancel={() => setEditing(null)}
          />
        )}

        <ul className="mt-3 space-y-2">
          {prompts.map((p, i) => (
            <li key={p.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={14} />
                </IconBtn>
                <IconBtn label="Move down" disabled={i === prompts.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown size={14} />
                </IconBtn>
                <IconBtn label="Edit" onClick={() => setEditing(editing === p.id ? null : p.id)}>
                  <Pencil size={14} />
                </IconBtn>
                <IconBtn label="Delete" onClick={() => save(prompts.filter((x) => x.id !== p.id))}>
                  <Trash2 size={14} />
                </IconBtn>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PLACES.map((place) => {
                  const on = p.places.includes(place);
                  return (
                    <button
                      key={place}
                      aria-pressed={on}
                      onClick={() => togglePlace(p, place)}
                      className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                        on ? 'bg-accent-soft font-medium text-accent-strong' : 'bg-panel text-mute hover:text-ink'
                      }`}
                    >
                      {PLACE_LABELS[place]}
                    </button>
                  );
                })}
              </div>
              {editing === p.id && <PromptForm initial={p} onSave={upsert} onCancel={() => setEditing(null)} />}
            </li>
          ))}
        </ul>

        <button
          onClick={() => save(DEFAULT_PROMPTS)}
          className="mt-3 flex items-center gap-1.5 text-xs text-mute transition-colors hover:text-ink"
        >
          <RotateCcw size={12} /> Reset to the default prompts
        </button>
      </section>
    </div>
  );
}

function PromptForm(props: { initial: Prompt; onSave: (p: Prompt) => void; onCancel: () => void }) {
  const [name, setName] = useState(props.initial.name);
  const [template, setTemplate] = useState(props.initial.template);
  const valid = name.trim() !== '' && template.trim() !== '';
  return (
    <div className="fade-up mt-3 space-y-2 rounded-xl bg-panel p-3">
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, for example Reply politely" className={field} />
      <textarea
        rows={4}
        value={template}
        onChange={(e) => setTemplate(e.target.value)}
        placeholder="What the AI should do with the selected text"
        className={`${field} resize-y leading-relaxed`}
      />
      <p className="text-[11px] leading-relaxed text-mute">
        <code className="text-ink">{'{{text}}'}</code> is the selected text (added at the end if missing).{' '}
        <code className="text-ink">{'{{language}}'}</code> is your language from Settings.{' '}
        <code className="text-ink">{'{{tone}}'}</code> lets you pick a tone each time.
      </p>
      <div className="flex justify-end gap-2">
        <button onClick={props.onCancel} className="rounded-full px-3 py-1.5 text-xs text-mute hover:text-ink">
          Cancel
        </button>
        <button
          disabled={!valid}
          onClick={() => props.onSave({ ...props.initial, name: name.trim(), template: template.trim() })}
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-strong disabled:bg-panel-hover disabled:text-mute"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function Toggle(props: { title: string; desc: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3">
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{props.title}</span>
        <span className="block text-xs text-mute">{props.desc}</span>
      </span>
      <input type="checkbox" checked={props.on} onChange={(e) => props.onChange(e.target.checked)} className="peer sr-only" />
      <span className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-panel-hover transition-colors peer-checked:bg-accent peer-focus-visible:ring-4 peer-focus-visible:ring-accent/20 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
    </label>
  );
}

function IconBtn(props: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      title={props.label}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
      className="grid size-7 place-items-center rounded-lg text-mute transition-colors hover:bg-panel hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {props.children}
    </button>
  );
}
