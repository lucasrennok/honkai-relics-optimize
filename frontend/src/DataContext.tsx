import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadGameData, type Character, type GameData, type RelicSet } from './lib/gameData';

interface Ctx {
  data: GameData | null;
  error: string | null;
  loading: boolean;
  charById: Map<string, Character>;
  setById: Map<string, RelicSet>;
  reload: (force?: boolean) => void;
  /** incrementa quando dados locais (recomendações editadas, meus personagens) mudam */
  rev: number;
  bump: () => void;
}

const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rev, setRev] = useState(0);

  const reload = useCallback((force = false) => {
    setLoading(true);
    loadGameData(force)
      .then((d) => { setData(d); setError(null); })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => reload(), [reload]);

  const value = useMemo<Ctx>(() => ({
    data, error, loading, rev,
    bump: () => setRev((r) => r + 1),
    reload,
    charById: new Map((data?.characters ?? []).map((c) => [c.id, c])),
    setById: new Map((data?.relicSets ?? []).map((s) => [s.id, s])),
  }), [data, error, loading, rev, reload]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useData fora do DataProvider');
  return c;
}
