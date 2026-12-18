import { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import PromptsView from '@/components/PromptsView';
import SettingsView from '@/components/SettingsView';
import { isConfigured } from '@/lib/providers';
import { pendingPromptItem } from '@/lib/storage';
import { useSettings } from '@/lib/useSettings';
import Chat from './App';
import { TOOLS, TOOL_IDS, type PageId } from './meta';
import { GrammarTab, OcrTab, TranslateTab, WriteTab } from './Tools';
import { PageHeader, onOpenSettings } from './ui';

export default function Shell() {
  const settings = useSettings();
  const [tab, setTab] = useState<PageId>('chat');

  // A right-click action queues a prompt for the chat, so show the chat.
  useEffect(() => {
    void pendingPromptItem.getValue().then((v) => v && setTab('chat'));
    const unwatch = pendingPromptItem.watch((v) => {
      if (v) setTab('chat');
    });
    const unlisten = onOpenSettings(() => setTab('settings'));
    return () => {
      unwatch();
      unlisten();
    };
  }, []);

  if (!settings) return null;
  const ready = isConfigured(settings);

  // Every tab stays mounted so input and results survive a tab switch.
  const pane = (id: PageId, node: React.ReactNode) => (
    <div className={`${tab === id ? 'flex' : 'hidden'} min-w-0 flex-1`}>{node}</div>
  );

  return (
    <div className="flex h-screen bg-paper text-ink">
      <nav className="flex w-[62px] shrink-0 flex-col items-center gap-0.5 border-r border-line bg-panel py-3">
        <div className="mb-3">
          <Logo size={34} />
        </div>
        {TOOL_IDS.map((id) => (
          <RailButton key={id} id={id} on={tab === id} onClick={() => setTab(id)} />
        ))}
        <div className="mt-auto">
          <RailButton id="prompts" on={tab === 'prompts'} onClick={() => setTab('prompts')} />
          <RailButton id="settings" on={tab === 'settings'} onClick={() => setTab('settings')} dot={!ready} />
        </div>
      </nav>
      {pane('chat', <Chat />)}
      {pane('write', <WriteTab settings={settings} />)}
      {pane('translate', <TranslateTab settings={settings} />)}
      {pane('grammar', <GrammarTab settings={settings} />)}
      {pane('ocr', <OcrTab settings={settings} active={tab === 'ocr'} />)}
      {pane(
        'prompts',
        <div className="flex h-screen min-w-0 flex-1 flex-col">
          <PageHeader id="prompts" />
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <PromptsView />
          </div>
        </div>,
      )}
      {pane(
        'settings',
        <div className="flex h-screen min-w-0 flex-1 flex-col">
          <PageHeader id="settings" />
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <SettingsView />
          </div>
        </div>,
      )}
    </div>
  );
}

function RailButton(props: { id: PageId; on: boolean; onClick: () => void; dot?: boolean }) {
  const { label, icon: Icon } = TOOLS[props.id]!;
  const { on } = props;
  return (
    <button
      onClick={props.onClick}
      title={label}
      aria-label={label}
      aria-current={on}
      className="group relative flex w-[62px] flex-col items-center gap-1 py-1.5"
    >
      {on && <span className="absolute left-0 top-2.5 h-8 w-[3px] rounded-r-full bg-accent" />}
      <span
        className={`relative grid size-10 place-items-center rounded-xl transition ${
          on ? 'bg-surface text-accent shadow-sm' : 'text-mute group-hover:bg-panel-hover group-hover:text-ink'
        }`}
      >
        <Icon size={20} strokeWidth={on ? 2.2 : 1.8} />
        {props.dot && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger ring-2 ring-panel" />}
      </span>
      <span className={`text-[10px] leading-none ${on ? 'font-semibold text-ink' : 'text-mute'}`}>{label}</span>
    </button>
  );
}
