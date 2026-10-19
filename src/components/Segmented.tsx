export function Segmented<T extends string>(props: { value: T; onChange: (v: T) => void; options: readonly T[] }) {
  return (
    <div className="flex rounded-xl bg-panel p-1 text-sm">
      {props.options.map((o) => (
        <button
          key={o}
          onClick={() => props.onChange(o)}
          className={`flex-1 rounded-lg py-1.5 transition ${
            props.value === o ? 'bg-surface font-medium shadow-sm' : 'text-mute hover:text-ink'
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
