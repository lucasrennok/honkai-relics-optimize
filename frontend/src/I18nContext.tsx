import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { browserLang, detectLangByIp, translate, type Key, type Lang } from './lib/i18n';
import { getSettings, setSettings } from './lib/storage';

interface Ctx {
  lang: Lang;
  /** escolha do usuário: 'auto' segue a região */
  choice: 'auto' | Lang;
  setChoice: (c: 'auto' | Lang) => void;
  t: (key: Key, vars?: Record<string, string | number>) => string;
}

const I18nCtx = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<'auto' | Lang>(() => getSettings().lang);
  const [detected, setDetected] = useState<Lang>(browserLang);

  useEffect(() => {
    if (choice === 'auto') detectLangByIp().then(setDetected);
  }, [choice]);

  const lang = choice === 'auto' ? detected : choice;

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
    document.title = lang === 'pt'
      ? 'Honkai Relics — Builds e Relíquias de Honkai: Star Rail'
      : 'Honkai Relics — Honkai: Star Rail Builds & Relics';
  }, [lang]);

  const setChoice = useCallback((c: 'auto' | Lang) => {
    setSettings({ ...getSettings(), lang: c });
    setChoiceState(c);
  }, []);

  const value = useMemo<Ctx>(() => ({
    lang, choice, setChoice,
    t: (key, vars) => translate(lang, key, vars),
  }), [lang, choice, setChoice]);

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const c = useContext(I18nCtx);
  if (!c) throw new Error('useI18n fora do I18nProvider');
  return c;
}
