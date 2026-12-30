import { Calendar, Check, List, MoreHorizontal, Plus } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

// Pages that are opened from another page than the menu.
const PARENTS = { habits: 'more' };

// A word that is too long for its fifth of a narrow phone is divided, so that no language breaks the bar.
const LINK_STYLE = 'flex min-w-0 flex-col items-center gap-0.5 rounded-xl py-1.5 text-center text-[13px] font-medium leading-tight '
  + 'hyphens-auto [overflow-wrap:anywhere] '
  + 'md:flex-row md:gap-3.5 md:px-4 md:py-3 md:text-start md:text-lg';

function PageLink({ page, icon, label, isCurrent }) {
  const Icon = icon;

  return (
    <a
      href={`#${page}`}
      aria-current={isCurrent ? 'page' : undefined}
      className={`${LINK_STYLE} ${isCurrent ? 'text-accent md:bg-zinc-100' : 'text-zinc-600 hover:text-zinc-950'}`}
    >
      <Icon className="h-6 w-6 flex-shrink-0" aria-hidden="true" />
      {label}
    </a>
  );
}

// A bar at the bottom on a phone, a column at the side on a computer.
export function Navigation({ page, onAdd }) {
  const { t } = useLanguage();
  const link = (name, icon) => (
    <PageLink page={name} icon={icon} label={t(`nav.${name}`)} isCurrent={(PARENTS[page] ?? page) === name} />
  );

  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-center border-t border-zinc-200 bg-white px-1 pb-2 pt-1.5 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-shrink-0 md:flex-col md:items-stretch md:gap-1 md:border-e md:border-t-0 md:px-4 md:py-7"
    >
      {link('today', Check)}
      {link('calendar', Calendar)}
      <button
        type="button"
        onClick={onAdd}
        className={`${LINK_STYLE} text-zinc-950 md:order-first md:mb-3 md:rounded-full md:bg-accent md:font-semibold md:text-white md:hover:bg-accent-dark`}
      >
        <span className="grid h-8 w-11 place-items-center rounded-full bg-accent text-white md:h-6 md:w-6 md:bg-transparent">
          <Plus className="h-6 w-6" aria-hidden="true" />
        </span>
        {t('common.add')}
      </button>
      {link('tasks', List)}
      {link('more', MoreHorizontal)}
    </nav>
  );
}
