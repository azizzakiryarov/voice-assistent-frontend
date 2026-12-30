import { Check } from 'lucide-react';

// The habits to tick off for one day.
export function HabitChoice({ habits, day, onToggle }) {
  return (
    <ul>
      {habits.map(({ id, name, doneDays }) => {
        const isDone = doneDays.includes(day);
        return (
          <li key={id} className="border-b border-zinc-200 last:border-b-0">
            <button
              type="button"
              onClick={() => onToggle(id)}
              aria-pressed={isDone}
              className="flex min-h-14 w-full items-center gap-4 py-2 text-start text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-950"
            >
              <span className={`grid h-9 w-9 flex-none place-items-center rounded-full border-[2.5px] ${
                isDone ? 'border-accent bg-accent text-white' : 'border-zinc-400'
              }`}
              >
                {isDone && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}
              </span>
              <bdi className="min-w-0 break-words">{name}</bdi>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
