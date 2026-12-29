import { LogIn } from 'lucide-react';
import { loginWithGoogle } from '../api';
import { LanguagePicker } from '../components/LanguagePicker';
import { useLanguage } from '../i18n/LanguageContext';

export function LoginPage() {
  const { t } = useLanguage();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md space-y-5">
        <div>
          <h1 className="text-3xl font-bold">{t('app.title')}</h1>
          <p className="mt-2 leading-7 text-zinc-600">{t('auth.intro')}</p>
        </div>
        <button
          type="button"
          onClick={loginWithGoogle}
          className="flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          <LogIn className="h-5 w-5" aria-hidden="true" />
          {t('auth.login')}
        </button>
        <LanguagePicker />
      </div>
    </main>
  );
}
