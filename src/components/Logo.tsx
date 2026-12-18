import { Sparkles } from 'lucide-react';

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center rounded-[28%] bg-accent text-accent-ink"
      style={{ width: size, height: size }}
    >
      <Sparkles size={size * 0.58} strokeWidth={2.2} />
    </div>
  );
}
