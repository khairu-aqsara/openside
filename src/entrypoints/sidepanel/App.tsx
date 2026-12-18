import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Globe,
  History,
  Languages,
  Lightbulb,
  Loader2,
  Mail,
  MessagesSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Markdown } from '@/components/Markdown';
import { ACCEPT, pageAttachment, readAttachment, toTurn } from '@/lib/attachments';
import { readTab } from '@/lib/page';
import { isConfigured, streamChat } from '@/lib/providers';
import { deleteChat, listChats, pendingPromptItem, saveChat, settingsItem } from '@/lib/storage';
import type { Attachment, Chat, Message, Settings } from '@/lib/types';
import { type ActiveTab, useActiveTab } from '@/lib/useActiveTab';
import { useSettings } from '@/lib/useSettings';
import { seekVideo, videoId } from '@/lib/youtube';
import { ConnectBanner, ErrorNote, PageHeader } from './ui';

const uid = () => crypto.randomUUID();
const newChat = (): Chat => ({ id: uid(), title: 'New chat', createdAt: Date.now(), updatedAt: Date.now(), messages: [] });
const titleFrom = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 48) || 'New chat';

const SUGGESTIONS = [
  { icon: Mail, text: 'Write a polite email asking for a deadline extension' },
  { icon: Languages, text: 'Translate this into Spanish: ' },
  { icon: FileText, text: 'Summarize the key points of this text: ' },
  { icon: Lightbulb, text: 'Give me 5 ideas for a weekend project' },
];

interface SendOptions {
  /** Start a new chat instead of continuing the current one. */
  fresh?: boolean;
  /** Continue from this chat state instead of the current one (used by regenerate). */
  base?: Chat;
  /** Files sent with the message. */
  attachments?: Attachment[];
}

export default function App() {
  const settings = useSettings();
  const [chat, setChat] = useState<Chat>(newChat);
  const [chats, setChats] = useState<Chat[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const tab = useActiveTab();
  // Off by default: page text goes to the provider only when the user turns this on.
  const [pageOn, setPageOn] = useState(false);
  const chatRef = useRef(chat);
  chatRef.current = chat;
  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  const refreshList = useCallback(() => listChats().then(setChats), []);
  useEffect(() => {
    void refreshList();
  }, [refreshList]);
  // Braces matter: an effect must not return scrollIntoView's result, React treats it as a cleanup function.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [chat.messages]);

  const send = useCallback(
    async (text: string, opts: SendOptions = {}) => {
      const attachments = opts.attachments?.length ? opts.attachments : undefined;
      if (!settings || (!text.trim() && !attachments)) return;
      if (busy && !opts.fresh) return;
      abortRef.current?.abort();

      const now = Date.now();
      const userMsg: Message = { id: uid(), role: 'user', content: text.trim(), attachments, createdAt: now };
      const botMsg: Message = { id: uid(), role: 'assistant', content: '', createdAt: now, model: settings.model };
      const base = opts.fresh ? newChat() : (opts.base ?? chatRef.current);
      const history = [...base.messages, userMsg];
      let current: Chat = {
        ...base,
        title: base.messages.length ? base.title : titleFrom(text || attachments?.[0]?.name || ''),
        messages: [...history, botMsg],
        updatedAt: now,
      };
      const patchBot = (patch: Partial<Message>) => {
        current = { ...current, messages: current.messages.map((m) => (m.id === botMsg.id ? { ...m, ...patch } : m)) };
        setChat(current);
      };

      const run = ++runRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      setChat(current);
      setBusy(true);

      try {
        let acc = '';
        const stream = streamChat({
          settings,
          signal: controller.signal,
          sessionId: current.id,
          messages: history.map(toTurn),
        });
        for await (const chunk of stream) {
          acc += chunk;
          patchBot({ content: acc });
        }
      } catch (e) {
        if (!controller.signal.aborted) patchBot({ error: e instanceof Error ? e.message : String(e) });
      } finally {
        // Drop a reply that is still empty (stopped before the first token).
        current = {
          ...current,
          updatedAt: Date.now(),
          messages: current.messages.filter((m) => m.id !== botMsg.id || m.content || m.error),
        };
        if (run === runRef.current) {
          setChat(current);
          setBusy(false);
        }
        await saveChat(current);
        void refreshList();
      }
    },
    [settings, busy, refreshList],
  );

  // Pick up prompts queued by the context menu and the YouTube button.
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    if (!settings) return;
    const take = async () => {
      const pending = await pendingPromptItem.getValue();
      if (!pending) return;
      await pendingPromptItem.setValue(null);
      void sendRef.current(pending.prompt, { fresh: true, attachments: pending.page && [pageAttachment(pending.page)] });
    };
    void take();
    return pendingPromptItem.watch((v) => v && void take());
  }, [settings !== null]);

  const regenerate = () => {
    const msgs = chat.messages;
    const lastUser = msgs.findLastIndex((m) => m.role === 'user');
    const prompt = msgs[lastUser];
    if (!prompt) return;
    void send(prompt.content, { base: { ...chat, messages: msgs.slice(0, lastUser) }, attachments: prompt.attachments });
  };

  const startNew = () => {
    abortRef.current?.abort();
    setChat(newChat());
    setShowHistory(false);
    setDraft('');
    setFiles([]);
  };

  if (!settings) return null;
  const ready = isConfigured(settings);
  const lastId = chat.messages.at(-1)?.id;
  // A chat about a YouTube video: time stamps in replies play the video from that point.
  const video = chat.messages.flatMap((m) => m.attachments ?? []).find((a) => a.url && videoId(a.url))?.url;

  return (
    <div className="flex h-screen min-w-0 flex-1 flex-col text-ink">
      <PageHeader
        id="chat"
        subtitle={chat.messages.length ? chat.title : undefined}
        right={
          <div className="flex items-center gap-0.5">
            <IconButton label="New chat" onClick={startNew}><Plus size={18} /></IconButton>
            <IconButton label="History" active={showHistory} onClick={() => setShowHistory((v) => !v)}><History size={18} /></IconButton>
          </div>
        }
      />

      {showHistory ? (
        <HistoryList
          chats={chats}
          activeId={chat.id}
          onOpen={(c) => { abortRef.current?.abort(); setChat(c); setShowHistory(false); }}
          onDelete={async (id) => { await deleteChat(id); void refreshList(); if (id === chat.id) setChat(newChat()); }}
          onClose={() => setShowHistory(false)}
        />
      ) : (
        <main className="flex-1 overflow-y-auto">
          {chat.messages.length === 0 ? (
            <EmptyState ready={ready} onPick={setDraft} />
          ) : (
            <div className="space-y-6 px-4 py-5">
              {chat.messages.map((m) => (
                <Bubble
                  key={m.id}
                  message={m}
                  video={video}
                  streaming={busy && m.id === lastId}
                  canRegenerate={!busy && m.id === lastId && m.role === 'assistant'}
                  onRegenerate={regenerate}
                />
              ))}
            </div>
          )}
          <div ref={bottomRef} />
        </main>
      )}

      <Composer
        settings={settings}
        busy={busy}
        ready={ready}
        text={draft}
        setText={setDraft}
        files={files}
        setFiles={setFiles}
        onSend={(t, page) => {
          setDraft('');
          setFiles([]);
          // Send the page once per chat while it stays the same. The model keeps it in the history.
          const sent = page && chat.messages.some((m) => m.attachments?.some((a) => a.url === page.url && a.data === page.data));
          void send(t, { attachments: page && !sent ? [page, ...files] : files });
        }}
        onStop={() => abortRef.current?.abort()}
        tab={tab}
        pageOn={pageOn}
        setPageOn={setPageOn}
      />
    </div>
  );
}

function IconButton(props: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      title={props.label}
      aria-label={props.label}
      onClick={props.onClick}
      className={`grid size-8 place-items-center rounded-lg text-mute transition-colors hover:bg-panel-hover hover:text-ink ${
        props.active ? 'bg-panel text-ink' : ''
      }`}
    >
      {props.children}
    </button>
  );
}

function EmptyState({ ready, onPick }: { ready: boolean; onPick: (text: string) => void }) {
  return (
    <div className="px-5 pb-6 pt-14">
      <Logo size={44} />
      <h1 className="mt-4 font-serif text-[28px] leading-tight tracking-[-0.3px]">Hi, how can I help?</h1>
      {ready ? (
        <>
          <p className="mt-1 text-sm text-mute">Ask anything, or select text on a page and right-click it.</p>
          <div className="mt-6 space-y-2">
            {SUGGESTIONS.map(({ icon: Icon, text }) => (
              <button
                key={text}
                onClick={() => onPick(text)}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-left text-sm transition hover:border-accent/40 hover:bg-panel"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Icon size={16} />
                </span>
                <span className="line-clamp-2">{text}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5">
          <ConnectBanner />
        </div>
      )}
    </div>
  );
}

function Bubble(props: { message: Message; video?: string; streaming: boolean; canRegenerate: boolean; onRegenerate: () => void }) {
  const { message, streaming, video } = props;
  const [copied, setCopied] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {message.attachments && <AttachmentList items={message.attachments} />}
        {message.content && (
          <div className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-panel-hover px-3.5 py-2.5 text-sm leading-relaxed">
            {message.content}
          </div>
        )}
      </div>
    );
  }

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex gap-2.5">
      <Logo size={22} />
      <div className="min-w-0 flex-1">
        {message.content ? (
          <Markdown onTime={video ? (s) => void seekVideo(video, s) : undefined}>{message.content}</Markdown>
        ) : streaming && !message.error ? (
          <TypingDots />
        ) : null}
        {message.error && <ErrorNote text={message.error} />}
        {!streaming && message.content && (
          <div className="mt-1.5 flex items-center gap-1 text-mute">
            <button
              onClick={copy}
              title="Copy"
              className="grid size-7 place-items-center rounded-md hover:bg-panel-hover hover:text-ink"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
            {props.canRegenerate && (
              <button
                onClick={props.onRegenerate}
                title="Regenerate"
                className="grid size-7 place-items-center rounded-md hover:bg-panel-hover hover:text-ink"
              >
                <RefreshCw size={14} />
              </button>
            )}
            {message.model && <span className="ml-1 truncate text-xs">{message.model}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function TypingDots() {
  return (
    <div className="flex h-6 items-center gap-1" aria-label="Generating">
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="size-1.5 animate-bounce rounded-full bg-mute" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </div>
  );
}

/** Attached files: image thumbnails and file chips. Pass onRemove to show remove buttons. */
function AttachmentList(props: { items: Attachment[]; onRemove?: (id: string) => void; end?: boolean }) {
  return (
    <div className={`flex max-w-full flex-wrap gap-1.5 ${props.end === false ? '' : 'justify-end'}`}>
      {props.items.map((a) => (
        <div key={a.id} className="group relative">
          {a.kind === 'image' ? (
            <img src={a.data} alt={a.name} title={a.name} className="size-16 rounded-lg border border-line object-cover" />
          ) : (
            <div title={a.name} className="flex h-16 w-44 items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-panel-hover text-accent">
                {a.url ? <Globe size={17} /> : <FileText size={17} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{a.name}</span>
                <span className="block text-[11px] text-mute">
                  {a.url ? (/youtube\.com\/watch/.test(a.url) ? 'YouTube video' : 'Web page') : /\.pdf$/i.test(a.name) ? 'PDF' : 'Text'}
                  {a.truncated ? ' · cut to 100k chars' : ''}
                </span>
              </span>
            </div>
          )}
          {props.onRemove && (
            <button
              onClick={() => props.onRemove!(a.id)}
              title={`Remove ${a.name}`}
              aria-label={`Remove ${a.name}`}
              className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-ink text-surface"
            >
              <X size={11} strokeWidth={3} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

const MAX_FILES = 10;

function Composer(props: {
  settings: Settings;
  busy: boolean;
  ready: boolean;
  text: string;
  setText: (t: string) => void;
  files: Attachment[];
  setFiles: React.Dispatch<React.SetStateAction<Attachment[]>>;
  onSend: (t: string, page?: Attachment) => void;
  onStop: () => void;
  tab: ActiveTab | null;
  pageOn: boolean;
  setPageOn: (on: boolean) => void;
}) {
  const { text, setText, files, setFiles, ready, busy, tab } = props;
  const withPage = props.pageOn && !!tab?.readable;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(0);
  const [fileError, setFileError] = useState('');
  const [over, setOver] = useState(false);
  const canSend = ready && !busy && reading === 0 && (text.trim() !== '' || files.length > 0);

  // Grow with content up to a cap.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const addFiles = async (list: File[]) => {
    if (!ready || list.length === 0) return;
    const room = MAX_FILES - files.length;
    const errors = list.length > room ? [`You can attach up to ${MAX_FILES} files.`] : [];
    setFileError('');
    setReading((n) => n + 1);
    for (const file of list.slice(0, Math.max(room, 0))) {
      try {
        const a = await readAttachment(file);
        setFiles((prev) => [...prev, a]);
      } catch (e) {
        errors.push(e instanceof Error ? e.message : `Could not read ${file.name}.`);
      }
    }
    setReading((n) => n - 1);
    setFileError(errors.join(' '));
  };

  // Read the page at send time, so the model gets the page as it is now.
  const submit = async () => {
    if (!canSend) return;
    let page: Attachment | undefined;
    if (withPage && tab) {
      setReading((n) => n + 1);
      const read = await readTab(tab.id, true);
      setReading((n) => n - 1);
      if (!read?.text.trim()) return setFileError(`Could not read this ${tab.video ? 'video' : 'page'}. Reload the page and try again.`);
      page = pageAttachment(read);
    }
    setFileError('');
    props.onSend(text, page);
  };

  return (
    <div className="shrink-0 px-3 pb-3 pt-1">
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          void addFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {fileError && <p className="mb-1.5 px-1 text-xs text-danger">{fileError}</p>}
      <div
        onDragOver={(e) => {
          if (!ready || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          void addFiles([...e.dataTransfer.files]);
        }}
        className={`rounded-2xl border bg-surface p-2 shadow-sm transition focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10 ${
          over ? 'border-accent bg-accent-soft' : 'border-line'
        }`}
      >
        {(files.length > 0 || reading > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 px-1 pb-2 pt-1">
            <AttachmentList items={files} end={false} onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))} />
            {reading > 0 && (
              <span className="flex h-16 items-center gap-1.5 px-2 text-xs text-mute">
                <Loader2 size={14} className="animate-spin" /> Reading…
              </span>
            )}
          </div>
        )}
        {ready && tab && (
          <button
            onClick={() => props.setPageOn(!props.pageOn)}
            disabled={!tab.readable}
            aria-pressed={withPage}
            title={
              !tab.readable
                ? 'OpenSide cannot read this page. Reload it, or open a normal web page.'
                : withPage
                  ? 'Stop sending this page with your messages'
                  : 'Send this page with your message, so you can ask about it'
            }
            className={`mx-1 mb-1 flex max-w-[calc(100%-8px)] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              withPage ? 'border-accent/40 bg-accent-soft text-ink' : 'border-line text-mute enabled:hover:bg-panel-hover enabled:hover:text-ink'
            }`}
          >
            {withPage ? (
              <Check size={12} className="shrink-0 text-accent" />
            ) : tab.readable ? (
              <Plus size={12} className="shrink-0 text-accent" />
            ) : (
              <Globe size={12} className="shrink-0" />
            )}
            {tab.readable && !withPage && (
              <span className="shrink-0 font-medium text-accent-strong">{tab.video ? 'Ask about this video' : 'Ask about this page'}</span>
            )}
            <span className="truncate">{tab.readable ? tab.title : 'Can’t read this page'}</span>
          </button>
        )}
        <textarea
          ref={inputRef}
          value={text}
          rows={1}
          disabled={!ready}
          placeholder={
            ready
              ? over
                ? 'Drop files to attach'
                : withPage
                  ? tab?.video
                    ? 'Ask about this video…'
                    : 'Ask about this page…'
                  : 'Ask anything…'
              : 'Connect your AI to start chatting'
          }
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pasted = [...e.clipboardData.files];
            if (!pasted.length) return;
            e.preventDefault();
            void addFiles(pasted);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          className="block max-h-40 w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed outline-none placeholder:text-mute"
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={!ready}
              title="Attach images, PDFs, or text files"
              aria-label="Attach files"
              className="grid size-8 shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-panel-hover hover:text-ink disabled:opacity-40"
            >
              <Paperclip size={17} />
            </button>
            {ready && <ModelChip settings={props.settings} />}
          </div>
          {busy ? (
            <button
              onClick={props.onStop}
              title="Stop generating"
              className="grid size-8 place-items-center rounded-full bg-ink text-surface"
            >
              <Square size={13} fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={!canSend}
              title="Send"
              className="grid size-8 place-items-center rounded-full bg-accent text-white transition hover:bg-accent-strong active:scale-95 disabled:bg-panel-hover disabled:text-mute"
            >
              <ArrowUp size={17} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ModelChip({ settings, className = 'max-w-[70%]' }: { settings: Settings; className?: string }) {
  if (settings.models.length === 0) {
    return <span className={`${className} truncate px-2 text-xs text-mute`}>{settings.model || 'No model selected'}</span>;
  }
  // Keep a manually saved model selectable even if the endpoint no longer lists it.
  const options = settings.models.includes(settings.model) || !settings.model ? settings.models : [settings.model, ...settings.models];
  return (
    <label className={`relative flex ${className} items-center rounded-full bg-panel text-xs transition-colors hover:bg-panel-hover`}>
      <select
        value={settings.model}
        onChange={(e) => void settingsItem.setValue({ ...settings, model: e.target.value })}
        className="w-full cursor-pointer appearance-none truncate bg-transparent py-1.5 pl-2.5 pr-7 outline-none"
      >
        {!settings.model && <option value="">Select a model</option>}
        {options.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2 text-mute" />
    </label>
  );
}

const DAY = 86_400_000;

function dayGroup(t: number): string {
  const today = new Date().setHours(0, 0, 0, 0);
  if (t >= today) return 'Today';
  if (t >= today - DAY) return 'Yesterday';
  if (t >= today - 7 * DAY) return 'Previous 7 days';
  return 'Older';
}

function timeLabel(t: number): string {
  const d = new Date(t);
  return t >= new Date().setHours(0, 0, 0, 0)
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function HistoryList(props: {
  chats: Chat[];
  activeId: string;
  onOpen: (c: Chat) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = props.chats.filter(
    (c) => !q || c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q)),
  );
  const groups = new Map<string, Chat[]>();
  for (const c of shown) groups.set(dayGroup(c.updatedAt), [...(groups.get(dayGroup(c.updatedAt)) ?? []), c]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 px-3 pb-2">
        <button
          onClick={props.onClose}
          title="Back to chat"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-mute hover:bg-panel-hover hover:text-ink"
        >
          <ArrowLeft size={17} />
        </button>
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 shadow-sm focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10">
          <Search size={14} className="text-mute" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${props.chats.length} ${props.chats.length === 1 ? 'chat' : 'chats'}`}
            className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-mute"
          />
        </label>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {props.chats.length === 0 ? (
          <div className="flex flex-col items-center px-6 pt-16 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-panel text-mute">
              <MessagesSquare size={22} />
            </span>
            <p className="mt-3 text-sm font-medium">No chats yet</p>
            <p className="mt-0.5 text-xs text-mute">Your conversations are saved here, in this browser only.</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="pt-10 text-center text-sm text-mute">No chat matches “{query}”.</p>
        ) : (
          [...groups].map(([group, list]) => (
            <section key={group} className="mt-2">
              <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-mute">{group}</p>
              <ul className="space-y-0.5">
                {list.map((c) => {
                  const last = c.messages.at(-1)?.content.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
                  return (
                    <li
                      key={c.id}
                      className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors hover:bg-panel ${
                        c.id === props.activeId ? 'bg-accent-soft' : ''
                      }`}
                    >
                      <button className="min-w-0 flex-1 text-left" onClick={() => props.onOpen(c)}>
                        <span className="flex items-baseline gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.title}</span>
                          <span className="shrink-0 text-[11px] text-mute">{timeLabel(c.updatedAt)}</span>
                        </span>
                        {last && <span className="mt-0.5 block truncate text-xs text-mute">{last}</span>}
                      </button>
                      <button
                        title="Delete chat"
                        aria-label="Delete chat"
                        onClick={() => props.onDelete(c.id)}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-mute opacity-0 transition hover:bg-panel-hover hover:text-danger focus:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
