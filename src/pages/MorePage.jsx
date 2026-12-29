import { LogOut } from 'lucide-react';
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

export function MorePage({ user, syncStatus, onLogout }) {
  const { t } = useLanguage();

  return (
    <>
      <PageHeader title={t('nav.more')} />
      <div className="max-w-2xl space-y-8">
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
