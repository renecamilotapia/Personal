import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import i18n, { resolveLanguage, SUPPORTED_LANGUAGES, type LanguagePreference } from '@/i18n';
import type { WeightUnit } from '@/lib/units';

const KEYS = { unit: 'weight_unit', language: 'language' } as const;

interface SettingsState {
  db: AppDb | null;
  weightUnit: WeightUnit;
  language: LanguagePreference;
  /** Lee los ajustes guardados. Se llama una vez al arrancar, tras las migraciones. */
  hydrate: (db: AppDb) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setLanguage: (lang: LanguagePreference) => void;
}

function isLanguagePref(v: string | null): v is LanguagePreference {
  return v === 'system' || SUPPORTED_LANGUAGES.includes(v as never);
}

export const useSettings = create<SettingsState>((set, get) => ({
  db: null,
  weightUnit: 'kg',
  language: 'system',

  hydrate: (db) => {
    const unit = getSetting(db, KEYS.unit);
    const lang = getSetting(db, KEYS.language);
    const language = isLanguagePref(lang) ? lang : 'system';
    set({ db, weightUnit: unit === 'lb' ? 'lb' : 'kg', language });
    void i18n.changeLanguage(resolveLanguage(language));
  },

  setWeightUnit: (weightUnit) => {
    const { db } = get();
    if (db) setSetting(db, KEYS.unit, weightUnit);
    set({ weightUnit });
  },

  setLanguage: (language) => {
    const { db } = get();
    if (db) setSetting(db, KEYS.language, language);
    set({ language });
    void i18n.changeLanguage(resolveLanguage(language));
  },
}));
