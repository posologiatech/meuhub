import { usePreferences } from "@/contexts/PreferencesContext";
import { t, type TranslationKey } from "@/i18n/translations";

export function useTranslation() {
  const { locale } = usePreferences();
  return {
    t: (key: TranslationKey) => t(key, locale),
    locale,
  };
}
