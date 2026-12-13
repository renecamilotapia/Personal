import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { en } from './locales/en';
import { es } from './locales/es';

export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
/** 'system' = seguir el idioma del dispositivo. */
export type LanguagePreference = Language | 'system';

export const resources = { es: { translation: es }, en: { translation: en } } as const;

export function detectSystemLanguage(): Language {
  for (const locale of getLocales()) {
    const code = locale.languageCode as Language | null;
    if (code && SUPPORTED_LANGUAGES.includes(code)) return code;
  }
  return 'es';
}

export function resolveLanguage(pref: LanguagePreference): Language {
  return pref === 'system' ? detectSystemLanguage() : pref;
}

// eslint-disable-next-line import/no-named-as-default-member
i18n.use(initReactI18next).init({
  resources,
  lng: detectSystemLanguage(),
  fallbackLng: 'es',
  interpolation: { escapeValue: false }, // React ya escapa
  returnNull: false,
});

export default i18n;
