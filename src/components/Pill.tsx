import { ChevronDown } from 'lucide-react';

/** A compact dropdown shown as a pill. The native select sits invisibly on top of it. */
export function Pill(props: { name: string; value: string; onChange: (v: string) => void; options: readonly string[]; hideName?: boolean }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center gap-1 rounded-full bg-panel px-2.5 py-1 text-xs transition-colors hover:bg-panel-hover">
      {!props.hideName && <span className="text-mute">{props.name}</span>}
      <span className="font-medium">{props.value}</span>
      <ChevronDown size={12} className="text-mute" />
      <select
        aria-label={props.name}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {props.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
