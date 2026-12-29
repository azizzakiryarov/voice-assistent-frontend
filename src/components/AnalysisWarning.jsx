import { useLanguage } from '../i18n/LanguageContext';

export function AnalysisWarning({ warning }) {
  const { codeText } = useLanguage();

  return (
    <>
      <span className="font-medium">{codeText('warning', warning.code)}</span>: <bdi>{warning.message}</bdi>
    </>
  );
}
