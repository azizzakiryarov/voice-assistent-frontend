import { LanguagePicker } from './LanguagePicker';

export function PageHeader({ title, subtitle }) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-balance text-3xl font-bold leading-tight first-letter:uppercase md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-zinc-600">{subtitle}</p>}
      </div>
      <LanguagePicker compact />
    </header>
  );
}
