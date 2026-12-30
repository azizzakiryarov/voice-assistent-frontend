import { CalendarCheck, ChevronRight, History, LogOut, Moon, Repeat, Sun } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useLanguage } from '../i18n/LanguageContext';

function SyncState({ name, state = 'CHECKING' }) {
  const { codeText } = useLanguage();
  const color = state === 'CONNECTED' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800';

  return (
    <div className="flex min-h-[3.75rem] items-center justify-between gap-3 border-b border-zinc-200 text-lg font-medium">
      <dt>{name}</dt>
      <dd className={`rounded-full px-3 py-1 text-sm ${color}`}>{codeText('sync.state', state)}</dd>
    </div>
  );
}

// Goes to a page if it gets href, and otherwise opens something on this one.
function Row({ icon, name, href, onOpen }) {
  const Icon = icon;
  const Element = href ? 'a' : 'button';
  return (
    <Element
      {...(href ? { href } : { type: 'button', onClick: onOpen })}
      className="flex min-h-[3.75rem] w-full items-center gap-4 border-b border-zinc-200 text-start text-lg font-medium"
    >
      <Icon className="h-6 w-6 flex-shrink-0 text-accent" aria-hidden="true" />
      <span className="flex-1">{name}</span>
      <ChevronRight className="h-5 w-5 flex-shrink-0 text-zinc-500 rtl:-scale-x-100" aria-hidden="true" />
    </Element>
  );
}

// canAnswer is false until the tasks have arrived: the questions end with choosing among them.
export function MorePage({ user, syncStatus, canAnswer, onStartDay, onEndDay, onPlanWeek, onEndWeek, onLogout }) {
  const { t } = useLanguage();

  return (
    <>
      <PageHeader title={t('nav.more')} />
      <div className="max-w-2xl space-y-8">
        <section>
          <h2 className="text-zinc-600">{t('more.day')}</h2>
          {canAnswer && <Row icon={Sun} name={t('startDay.open')} onOpen={onStartDay} />}
          {canAnswer && <Row icon={Moon} name={t('endDay.open')} onOpen={onEndDay} />}
          <Row icon={Repeat} name={t('habits.title')} href="#habits" />
        </section>

        {canAnswer && (
          <section>
            <h2 className="text-zinc-600">{t('more.week')}</h2>
            <Row icon={CalendarCheck} name={t('planWeek.open')} onOpen={onPlanWeek} />
            <Row icon={History} name={t('endWeek.open')} onOpen={onEndWeek} />
          </section>
        )}

        <section>
          <h2 className="text-zinc-600">{t('more.google')}</h2>
          <dl>
            <SyncState name={t('sync.calendar')} state={syncStatus?.googleCalendar} />
            <SyncState name={t('sync.tasks')} state={syncStatus?.googleTasks} />
          </dl>
        </section>

        <section>
          <h2 className="text-zinc-600">{t('more.account')}</h2>
          <div className="flex items-center gap-3 border-b border-zinc-200 py-3">
            {user.pictureUrl && (
              <img src={user.pictureUrl} alt="" className="h-11 w-11 rounded-full" referrerPolicy="no-referrer" />
            )}
            <div className="min-w-0">
              <p className="truncate text-lg font-medium"><bdi>{user.name || user.email}</bdi></p>
              <p className="truncate text-zinc-600"><bdi>{user.email}</bdi></p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-5 flex min-h-11 items-center gap-2 rounded-full bg-zinc-100 px-5 font-medium transition-colors hover:bg-zinc-200"
          >
            <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            {t('auth.logout')}
          </button>
        </section>
      </div>
    </>
  );
}
