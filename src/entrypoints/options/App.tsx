import { Logo } from '@/components/Logo';
import PromptsView from '@/components/PromptsView';
import SettingsView from '@/components/SettingsView';

export default function App() {
  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto max-w-lg px-5 py-10">
        <div className="mb-6 flex items-center gap-3">
          <Logo size={40} />
          <div>
            <h1 className="text-[28px] leading-tight">OpenSide settings</h1>
            <p className="text-xs text-mute">Bring your own AI. Requests go straight from your browser to your provider.</p>
          </div>
        </div>
        <SettingsView />
        <h2 className="mb-3 mt-8 text-[22px] leading-tight">Prompts and page tools</h2>
        <PromptsView />
      </div>
    </div>
  );
}
