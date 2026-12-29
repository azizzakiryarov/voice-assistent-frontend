import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const STYLES = {
  success: { box: 'border-emerald-200 bg-emerald-50', icon: 'text-emerald-600', Icon: CheckCircle },
  error: { box: 'border-rose-200 bg-rose-50', icon: 'text-rose-600', Icon: AlertCircle },
  warning: { box: 'border-amber-200 bg-amber-50', icon: 'text-amber-600', Icon: AlertCircle },
  info: { box: 'border-sky-200 bg-sky-50', icon: 'text-sky-600', Icon: Info },
};

export function Notifications({ notifications, onRemove }) {
  const { t } = useLanguage();

  return (
    <div role="status" className="fixed end-4 top-4 z-50 w-[min(22rem,calc(100vw-2rem))] space-y-2">
      {notifications.map(({ id, message, type }) => {
        const { box, icon, Icon } = STYLES[type] || STYLES.info;
        return (
          <div key={id} className={`flex animate-slide-in items-center justify-between gap-3 rounded-2xl border p-3 shadow-sm ${box}`}>
            <div className="flex items-center gap-2">
              <Icon className={`h-5 w-5 flex-shrink-0 ${icon}`} aria-hidden="true" />
              <p className="text-sm text-zinc-800">{message}</p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(id)}
              aria-label={t('common.close')}
              className="rounded p-1 text-zinc-500 transition-colors hover:bg-white/70 hover:text-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
