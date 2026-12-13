import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories/settings';
import type { AppDb } from '@/db/types';
import i18n, { resolveLanguage, SUPPORTED_LANGUAGES, type LanguagePreference } from '@/i18n';
import { DEFAULT_REST_SECONDS } from '@/lib/restTimer';
import type { WeightUnit } from '@/lib/units';

const KEYS = { unit: 'weight_unit', language: 'language', defaultRest: 'default_rest_seconds' } as const;

interface SettingsState {
  db: AppDb | null;
  weightUnit: WeightUnit;
  language: LanguagePreference;
  /** Descanso por defecto en segundos; 0 = no arrancar el temporizador. */
  defaultRestSeconds: number;
  /** Lee los ajustes guardados. Se llama una vez al arrancar, tras las migraciones. */
  hydrate: (db: AppDb) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setLanguage: (lang: LanguagePreference) => void;
  setDefaultRestSeconds: (seconds: number) => void;
}

function isLanguagePref(v: string | null): v is LanguagePreference {
  return v === 'system' || SUPPORTED_LANGUAGES.includes(v as never);
}

export const useSettings = create<SettingsState>((set, get) => ({
  db: null,
  weightUnit: 'kg',
  language: 'system',
  defaultRestSeconds: DEFAULT_REST_SECONDS,

  hydrate: (db) => {
    const unit = getSetting(db, KEYS.unit);
    const lang = getSetting(db, KEYS.language);
    const language = isLanguagePref(lang) ? lang : 'system';
    const rest = Number(getSetting(db, KEYS.defaultRest) ?? DEFAULT_REST_SECONDS);
    set({
      db,
      weightUnit: unit === 'lb' ? 'lb' : 'kg',
      language,
      defaultRestSeconds: Number.isFinite(rest) && rest >= 0 ? rest : DEFAULT_REST_SECONDS,
    });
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

  setDefaultRestSeconds: (defaultRestSeconds) => {
    const { db } = get();
    if (db) setSetting(db, KEYS.defaultRest, String(defaultRestSeconds));
    set({ defaultRestSeconds });
  },
}));
