import type { ContentPart, ChatTurn } from './providers';
import type { PageText } from './page';
import type { Attachment, Message } from './types';

/** Largest file the chat accepts. */
const MAX_BYTES = 20 * 1024 * 1024;
/** Text beyond this is cut, so one file cannot fill the model's context. */
const MAX_CHARS = 100_000;

const TEXT_TYPES = /^(text\/|application\/(json|xml|javascript|x-yaml|x-sh|sql))/;
const TEXT_EXTENSIONS =
  /\.(txt|md|markdown|csv|tsv|json|jsonl|xml|yaml|yml|toml|ini|log|html|htm|css|scss|js|jsx|ts|tsx|mjs|cjs|py|rb|php|go|rs|java|kt|swift|c|h|cpp|hpp|cs|sh|zsh|bash|sql|vue|svelte)$/i;

/** File types the file picker offers. */
export const ACCEPT = 'image/*,.pdf,text/*,.md,.csv,.json,.jsonl,.xml,.yaml,.yml,.log,.html,.css,.js,.jsx,.ts,.tsx,.py,.go,.rs,.java,.c,.cpp,.cs,.sh,.sql';

/** Scales the image down and returns a JPEG data URL, which keeps the request small. */
export async function imageToDataUrl(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.9);
}

/** Reads the text of every page. pdf.js loads only when the first PDF is attached. */
async function pdfText(file: File): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    pages.push(content.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join(''));
  }
  await task.destroy();
  return pages.join('\n\n');
}

/** Turns a picked, pasted, or dropped file into an attachment. Throws a message the user can read. */
export async function readAttachment(file: File): Promise<Attachment> {
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 20 MB.`);
  const base = { id: crypto.randomUUID(), name: file.name || 'Pasted file' };
  if (file.type.startsWith('image/')) {
    return { ...base, kind: 'image', data: await imageToDataUrl(file) };
  }
  let text: string;
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    text = await pdfText(file);
    if (!text.trim()) throw new Error(`${file.name} has no text layer. Scanned PDFs are not supported.`);
  } else if (TEXT_TYPES.test(file.type) || TEXT_EXTENSIONS.test(file.name)) {
    text = await file.text();
  } else {
    throw new Error(`${file.name}: use an image, a PDF, or a text file.`);
  }
  const truncated = text.length > MAX_CHARS;
  return { ...base, kind: 'text', data: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}

/** The open page's text as an attachment, cut like a text file. */
export function pageAttachment({ title, url, text }: PageText): Attachment {
  const truncated = text.length > MAX_CHARS;
  return { id: crypto.randomUUID(), name: title || url, kind: 'text', data: truncated ? text.slice(0, MAX_CHARS) : text, truncated, url };
}

/** The message as the model sees it: file text first, then images, then the question. */
export function toTurn({ role, content, attachments }: Message): ChatTurn {
  if (!attachments?.length) return { role, content };
  const parts: ContentPart[] = [];
  for (const a of attachments) {
    if (a.kind === 'image') parts.push({ type: 'image_url', image_url: { url: a.data } });
    else {
      const cut = a.truncated ? ' (cut to the first 100,000 characters)' : '';
      const head = a.url ? `Web page: ${a.name}\nURL: ${a.url}${cut}` : `File: ${a.name}${cut}`;
      parts.push({ type: 'text', text: `${head}\n\`\`\`\n${a.data}\n\`\`\`` });
    }
  }
  if (content) parts.push({ type: 'text', text: content });
  return { role, content: parts };
}
