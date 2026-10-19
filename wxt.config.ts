import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'OpenSide',
    description: 'Open-source AI sidebar. Bring your own API keys. Your data stays in your browser.',
    // Chrome's type allows only { email }. Browsers accept a plain name, and Firefox shows it.
    author: 'Khairu Aqsara' as unknown as { email: string },
    permissions: ['storage', 'sidePanel', 'contextMenus', 'activeTab', 'scripting'],
    // The user picks one endpoint. Settings asks for access to that host only, at runtime.
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    action: {
      default_title: 'Open OpenSide',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' },
    },
  },
});
