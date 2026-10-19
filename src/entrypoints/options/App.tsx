import { Logo } from '@/components/Logo';
import PromptsView from '@/components/PromptsView';
import SettingsView from '@/components/SettingsView';

export default function App() {
  return (
    <div className="min-h-screen bg-surface">
      <div className="mx-auto max-w-lg px-5 py-10">
        <div className="mb-6 flex items-center gap-3">
          <Logo size={40} />
          <div>
            <h1 className="font-serif text-[28px] leading-tight tracking-[-0.3px]">OpenSide settings</h1>
            <p className="text-xs text-mute">Bring your own AI. Requests go straight from your browser to your provider.</p>
          </div>
        </div>
        <SettingsView />
        <h2 className="mb-3 mt-8 font-serif text-[22px] leading-tight tracking-[-0.2px]">Prompts and page tools</h2>
        <PromptsView />
      </div>
    </div>
  );
}
