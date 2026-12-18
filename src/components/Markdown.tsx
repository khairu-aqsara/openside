import { isValidElement, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Play } from 'lucide-react';
import { toSeconds } from '@/lib/youtube';

const LANGUAGE_NAMES: Record<string, string> = {
  js: 'JavaScript', javascript: 'JavaScript', jsx: 'JSX', ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX',
  py: 'Python', python: 'Python', sh: 'Shell', bash: 'Bash', shell: 'Shell', zsh: 'Shell', json: 'JSON', html: 'HTML',
  xml: 'XML', css: 'CSS', scss: 'SCSS', sql: 'SQL', php: 'PHP', go: 'Go', rust: 'Rust', rs: 'Rust', java: 'Java',
  kotlin: 'Kotlin', swift: 'Swift', c: 'C', cpp: 'C++', csharp: 'C#', cs: 'C#', rb: 'Ruby', ruby: 'Ruby', yaml: 'YAML',
  yml: 'YAML', md: 'Markdown', markdown: 'Markdown', diff: 'Diff',
};

/** A video time stamp like [3:12] or [1:03:12], not already a link. */
const TIME = /\[((?:\d{1,2}:)?\d{1,2}:\d{2})\](?!\()/g;

/** Assistant text as Markdown, with highlighted code blocks. With `onTime`, video time stamps become buttons. */
export function Markdown({ children, onTime }: { children: string; onTime?: (seconds: number) => void }) {
  const text = onTime ? children.replace(TIME, (_, t: string) => `[${t}](#t=${toSeconds(t)})`) : children;
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre: CodeBlock,
          a: ({ node: _, href, children, ...p }) =>
            onTime && href?.startsWith('#t=') ? (
              <button
                type="button"
                title="Play from here"
                onClick={() => onTime(Number(href.slice(3)))}
                className="inline-flex items-center gap-0.5 rounded-md bg-accent-soft px-1.5 align-baseline font-mono text-[12px] font-medium text-accent transition-colors hover:bg-accent hover:text-accent-ink"
              >
                <Play size={9} fill="currentColor" />
                {children}
              </button>
            ) : (
              <a {...p} href={href} target="_blank" rel="noreferrer">{children}</a>
            ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** A fenced code block: the language and a copy button above the code. */
function CodeBlock({ children }: { children?: React.ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const className = isValidElement<{ className?: string }>(children) ? (children.props.className ?? '') : '';
  const lang = /language-([\w+#-]+)/.exec(className)?.[1]?.toLowerCase() ?? '';
  const copy = async () => {
    await navigator.clipboard.writeText(ref.current?.textContent ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-code-line bg-code">
      <div className="flex items-center justify-between border-b border-code-line bg-code-head py-1 pl-3.5 pr-1.5 font-sans text-xs text-code-mute">
        <span>{LANGUAGE_NAMES[lang] ?? (lang || 'Code')}</span>
        <button onClick={copy} className="flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-code-line hover:text-code-ink">
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre ref={ref} className="overflow-x-auto p-3.5">{children}</pre>
    </div>
  );
}
