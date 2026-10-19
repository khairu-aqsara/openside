import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { streamChat, type ChatTurn } from './providers';
import type { Settings } from './types';

export type Stream = (messages: ChatTurn[], signal: AbortSignal) => AsyncIterable<string>;

/** Runs one prompt at a time and streams the reply into `output`. */
export function useStream(stream: Stream | null) {
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (messages: ChatTurn[]) => {
      if (!stream) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setOutput('');
      setError('');
      setBusy(true);
      try {
        let acc = '';
        for await (const chunk of stream(messages, controller.signal)) {
          acc += chunk;
          setOutput(acc);
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (abortRef.current === controller) setBusy(false);
      }
    },
    [stream],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  useEffect(() => stop, [stop]);

  return { output, busy, error, run, stop };
}

/** Streams from the provider directly. Used by the one-shot tool tabs. */
export function useGenerate(settings: Settings | null) {
  const stream = useMemo<Stream | null>(
    () => (settings ? (messages, signal) => streamChat({ settings, messages, signal }) : null),
    [settings],
  );
  return useStream(stream);
}

export type Generator = ReturnType<typeof useStream>;
