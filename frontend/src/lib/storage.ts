// Pequeno wrapper de localStorage: tudo fica salvo no navegador de cada usuário.
const PREFIX = 'honkairelics.';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}

export function remove(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignora */
  }
}

export interface Settings {
  apiUrl: string; // URL do backend Nest (opcional)
  lang: 'auto' | 'pt' | 'en'; // 'auto' = detecta pela região (IP)
}

export const defaultSettings: Settings = {
  apiUrl: (import.meta.env.VITE_API_URL as string | undefined) ?? '',
  lang: 'auto',
};

export const getSettings = () => ({ ...defaultSettings, ...load<Partial<Settings>>('settings', {}) });
export const setSettings = (s: Settings) => save('settings', s);
