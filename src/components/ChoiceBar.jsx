// One choice out of a few, shown next to each other.
export function ChoiceBar({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full bg-zinc-100 p-1">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 rounded-full px-2 text-center font-medium leading-tight transition-colors disabled:opacity-60 ${
            value === option.value ? 'bg-zinc-950 text-white' : 'hover:bg-zinc-200'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
