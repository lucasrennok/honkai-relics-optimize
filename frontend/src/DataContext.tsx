import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useI18n } from './I18nContext';
import { loadGameData, type Character, type GameData, type LightCone, type RelicSet } from './lib/gameData';
import { buildsInfo, loadBuildSources } from './lib/recommendations';
import { getSettings } from './lib/storage';

interface Ctx {
  data: GameData | null;
  error: string | null;
  loading: boolean;
  charById: Map<string, Character>;
  setById: Map<string, RelicSet>;
  lcById: Map<string, LightCone>;
  builds: ReturnType<typeof buildsInfo>;
  reload: (force?: boolean) => void;
  /** incrementa quando dados locais ou fontes de builds mudam */
  rev: number;
  bump: () => void;
}

const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rev, setRev] = useState(0);
  const [builds, setBuilds] = useState(buildsInfo);

  const reload = useCallback((force = false) => {
    const { apiUrl } = getSettings();
    setLoading(true);
    loadGameData(lang, apiUrl, force)
      .then((d) => { setData(d); setError(null); })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
    // builds atualizadas chegam em segundo plano; até lá vale o JSON embutido
    loadBuildSources(apiUrl).then((info) => { setBuilds(info); setRev((r) => r + 1); });
  }, [lang]);

  useEffect(() => reload(), [reload]);

  const value = useMemo<Ctx>(() => ({
    data, error, loading, rev, builds,
    bump: () => setRev((r) => r + 1),
    reload,
    charById: new Map((data?.characters ?? []).map((c) => [c.id, c])),
    setById: new Map((data?.relicSets ?? []).map((s) => [s.id, s])),
    lcById: new Map((data?.lightCones ?? []).map((l) => [l.id, l])),
  }), [data, error, loading, rev, builds, reload]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData fora do DataProvider');
  return c;
}
