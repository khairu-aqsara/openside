# OpenSide

**A free, open-source AI sidebar for Chrome. Bring your own API key, and keep your data in your browser.**

Chat with your AI next to any web page. Rewrite, translate, and fix text where you type it. Draft email replies in Gmail and Outlook. Ask questions about a page, a PDF, or a YouTube video.

![OpenSide side panel: Chat with code, Translate with a tone, and the dark theme](docs/screenshots/hero.png)

## Why OpenSide exists

Many AI sidebar extensions with these features are paid. You buy a subscription or credits from the extension maker, often on top of the AI you already use.

OpenSide gives you the same everyday tools for free:

- **No subscription.** You connect your own provider, such as OpenAI, OpenRouter, Gemini, DeepSeek, Groq, or Command Code, and pay that provider only for what you use.
- **Free with a local model.** Connect Ollama, and the AI runs on your own computer at no cost.
- **No account, no server, no telemetry.** Requests go straight from your browser to your provider. Your settings, prompts, and chat history stay in your browser.
- **Open source.** You can read every line, change it, and build it yourself. The license is MIT.

OpenSide is modelled on the Sider extension.

## Quick start

1. Build OpenSide and load it in Chrome. See [Install](#install).
2. Click the OpenSide icon to open the side panel, and go to **Settings**.
3. Pick a provider, paste your API key, click **Connect**, and pick a model.

Then select text on any page, or start a chat.

## Features

### Side panel

Click the OpenSide icon in the toolbar to open the side panel. It has these pages:

| Page | What it does |
| --- | --- |
| **Chat** | Talk with your AI. Ask about the page in the open tab. Replies show Markdown and highlighted code. Attach images, PDFs, and text or code files. History is saved and searchable. |
| **Write** | Compose an email, message, post, essay, or cover letter. Reply mode writes a reply to a message you paste. Pick the format, tone, and length. |
| **Translate** | Translate into any language. Pick a tone, or keep the tone of the original. |
| **Grammar** | Fix spelling and grammar in the original language, and list the changes. |
| **OCR** | Get the text from an image. Paste, drop, or pick the image. |
| **Prompts** | Manage the prompts for the right-click menu and the selection toolbar, and turn the page tools on or off. |
| **Settings** | Connect your provider, pick a model, and set your preferences. |

### On web pages

![The selection toolbar rewrites a message in a text box, with a tone you can change](docs/screenshots/toolbar.png)

- **Right-click menu.** Select text, right-click, and choose **OpenSide** to run a prompt on it. Tone prompts have a submenu of tones. Right-click an empty part of a page and choose **Summarize this page with OpenSide**.
- **Selection toolbar.** Select text on any site to show a small toolbar with icons for Ask AI and your prompts. In a text field or an editor, the result can **Replace** the selection or **Insert below** it. Undo works as usual. Improve writing, Translate, and Change tone have a **Tone** pill in the result card: pick another tone, and the result is written again.
- **Summarize a YouTube video.** On a YouTube video page, a **Summarize video** button under the title opens the side panel and summarizes the video from its transcript. Time stamps such as [3:12] in the summary are links: click one to play the video from that point.
- **AI Reply for email.** In Gmail and Outlook on the web, an **AI Reply** button appears on an open email. It shows the sender's intent, suggests reply ideas, and writes a draft in the tone, length, and role you pick. **Insert** puts the draft in the reply box.

### Prompts

The default prompts are Explain, Summarize, Translate, Answer this question, Improve writing, Fix spelling and grammar, Change tone, Make shorter, Make longer, and Continue writing.

Each prompt has a **place**:

- **Menu**: the right-click menu.
- **Read**: the selection toolbar on page text.
- **Write**: the selection toolbar in text fields and editors.

A prompt template can use these variables:

| Variable | Value |
| --- | --- |
| `{{text}}` | The selected text |
| `{{language}}` | Your default translation language |
| `{{tone}}` | The tone you pick from the submenu |

You can add, edit, reorder, and delete prompts, or reset to the defaults. You can also hide the selection toolbar on a site.

### Chat with the open page

The chip above the chat box shows the title of the tab next to the side panel. Click the chip to turn it on. Your next message then includes the page title, URL, and text, so you can ask about the page. The chip is off by default, so page text goes to your provider only when you choose.

- The page goes into the chat once. Later questions about the same page do not send it again.
- Text longer than 100,000 characters is cut, and the page chip in the message says so.
- Chrome does not let extensions read some pages, such as `chrome://` pages and the Chrome Web Store. On those pages the chip says **Can't read this page**. A tab that was open before you installed or reloaded OpenSide must be reloaded first.

### Ask about a YouTube video

On a YouTube video page, the chip says **Ask about this video**. Turn it on, and Chat sends the video's transcript with timestamps instead of the page text.

- OpenSide reads the captions that the YouTube player loads. YouTube refuses caption requests that do not come from its player, so OpenSide uses the player's own request.
- If captions are off, OpenSide turns CC on for a moment so the player loads them, then turns CC off again.
- A video with no captions has no transcript. Chat then gets the page text, such as the title and description.

### Chat attachments

| File type | How the model gets it |
| --- | --- |
| Images | As a picture. This needs a model with vision. |
| PDF | As text. OpenSide reads the PDF in the browser with pdf.js. Scanned PDFs with no text layer are not supported. |
| Text and code files | As text. |

Limits: 10 files per message, 20 MB per file, and 100,000 characters of text per file. Longer text is cut, and the file chip says so.

### Appearance

The design follows [`DESIGN.md`](DESIGN.md): the Bloom theme, with warm off-white paper, umber ink, a terracotta accent, and the Ranade typeface. Light is the default. **Settings → Preferences → Appearance** also has Dark and System.

## Supported providers

![Settings with one-click providers, and the prompt manager](docs/screenshots/settings-prompts.png)

OpenSide works with any API that is compatible with the OpenAI Chat Completions API. Settings has presets for these providers:

| Provider | Base URL |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` |
| DeepSeek | `https://api.deepseek.com/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| Ollama (local) | `http://localhost:11434/v1` |
| Command Code | `https://api.commandcode.ai/provider/v1` |

For any other compatible endpoint, enter its base URL.

**Command Code:** OpenSide sends a `CommandCode-Session-Id` header to `commandcode.ai` hosts. A chat keeps one session ID for all its messages. Each tool run, selection toolbar run, and AI Reply gets a new session ID. Other providers do not get this header.

**Ollama:** start Ollama with `OLLAMA_ORIGINS="chrome-extension://*"` so it accepts requests from the extension.

## Privacy

- OpenSide has no backend. Requests go straight from your browser to the provider you choose.
- Your API key, settings, and prompts are kept in `chrome.storage.local`. Chat history is kept in IndexedDB in the extension.
- OpenSide asks for access to one host only: the host of the endpoint you connect.
- The content scripts on web pages do not store data in the page. They send requests through the extension's background worker.

## Install

OpenSide is not in the Chrome Web Store yet. Build it from source and load it as an unpacked extension.

### Requirements

- Node.js 22 or later (required by WXT 0.21)
- pnpm
- Chrome 116 or later (for the Side Panel API)

### Build

```bash
git clone https://github.com/khairu-aqsara/openside.git
cd openside
pnpm install
pnpm build
```

The build goes to `.output/chrome-mv3`.

### Load in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `.output/chrome-mv3` folder.
4. Pin OpenSide to the toolbar, then click its icon to open the side panel.

After you rebuild, click the reload button on the OpenSide card in `chrome://extensions`.

## First run

1. Open the side panel and go to **Settings**.
2. Pick a provider, or enter the base URL of another compatible endpoint.
3. Paste your API key. Use **Get a key** to open the provider's key page.
4. Click **Connect**. Chrome asks you to allow access to the provider's host.
5. Pick a model from the list.

Settings save automatically.

## Development

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts WXT in development mode, with a Chrome window that reloads on changes |
| `pnpm build` | Builds the production extension into `.output/chrome-mv3` |
| `pnpm zip` | Builds and packs a zip for the Chrome Web Store |
| `pnpm compile` | Type-checks with TypeScript |

### Tech stack

- [WXT](https://wxt.dev) 0.21 (Manifest V3)
- React 19 and TypeScript
- Tailwind CSS v4
- react-markdown, remark-gfm, and rehype-highlight for replies
- pdf.js for PDF text
- idb-keyval for chat history
- lucide-react for icons
- Ranade from Fontshare, bundled with the extension

### Project structure

```
src/
├── entrypoints/
│   ├── background.ts          Right-click menus, side panel behaviour, streaming for content scripts
│   ├── sidepanel/             Side panel: Shell (rail), Chat (App.tsx), Write/Translate/Grammar/OCR (Tools.tsx)
│   ├── options/               Options page: settings and prompts
│   ├── selection.content.tsx  Selection toolbar on all sites
│   ├── page-reader.content.ts Gives Chat the open page's text when you ask about the page
│   ├── youtube.content.ts     Gives Chat the video transcript on YouTube
│   └── email.content.tsx      AI Reply on Gmail and Outlook
├── components/
│   ├── page/                  UI shown inside web pages (shadow root): toolbar, AI Reply, shared kit
│   ├── SettingsView.tsx       Provider, key, model, preferences
│   ├── PromptsView.tsx        Prompt manager and page tool switches
│   └── Markdown.tsx           Markdown with highlighted code blocks
├── lib/
│   ├── providers/             OpenAI-compatible client: models, streaming chat, host permission
│   ├── prompts.ts             Default prompts and template rendering
│   ├── attachments.ts         Reading images, PDFs, and text files for Chat
│   ├── page.ts                Reading the open tab's text for Chat
│   ├── youtube.ts             Reading YouTube captions into a transcript
│   ├── mail.ts                Gmail and Outlook page adapters and email prompts
│   ├── remote.ts              Port that lets content scripts stream through the background worker
│   ├── storage.ts             Stored settings, prompts, page tools, chat history
│   └── theme.ts               Light, Dark, and System theme
└── assets/                    Theme tokens (theme.css), side panel styles (app.css), in-page styles (page.css)
```

### Notes for contributors

- Content scripts cannot call the provider directly, because the page's CORS rules apply to them. They stream through the background worker on the `openside:generate` port (`lib/remote.ts`).
- In-page UI is mounted in a shadow root with `mountPageUi` (`components/page/kit.tsx`). `page.css` uses pixel sizes, because rem units follow the host page's font size.
- Colours and fonts are tokens in `src/assets/theme.css`. Use the tokens, not raw colour values.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Keeps settings, prompts, and page tool switches |
| `sidePanel` | Shows the side panel |
| `contextMenus` | Adds the right-click menu |
| `activeTab`, `scripting` | Reads the page text for **Summarize this page**, and for Chat on tabs that loaded before OpenSide |
| Optional host access | Calls the one provider host you connect. Chrome asks when you click **Connect**. |

The content scripts run on all sites for the selection toolbar and the Chat page reader, on YouTube for transcripts, and on Gmail and Outlook for AI Reply. You can turn the selection toolbar and AI Reply off on the **Prompts** page. The page reader sends page text only when you turn on the page chip in Chat.

## Known limitations

- The Gmail and Outlook page selectors can break when those sites change their markup.
- The selection toolbar shows results as plain text, not Markdown.
- The in-page tools cannot load the bundled Ranade font, so they use the system sans.
- Code blocks without a language tag are not highlighted.
- Word, Excel, and scanned PDF files cannot be attached.
- Chat cannot read a PDF that is open in Chrome's PDF viewer. Download the PDF and attach it instead.
- YouTube transcripts depend on how the YouTube player loads captions. A YouTube change can break them. A transcript longer than 100,000 characters (about two hours of speech) is cut.

## License

OpenSide is released under the [MIT License](LICENSE).
