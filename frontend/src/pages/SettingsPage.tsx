import { useState } from 'react';
import { useData } from '../DataContext';
import { exportAll, importAll } from '../lib/myChars';
import { getSettings, remove, setSettings, type Settings } from '../lib/storage';

export default function SettingsPage() {
  const { data, reload, bump } = useData();
  const [s, setS] = useState<Settings>(getSettings());
  const [msg, setMsg] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `honkairelics-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (f?: File) => {
    if (!f) return;
    try {
      importAll(await f.text());
      setS(getSettings());
      bump();
      setMsg('Backup restaurado.');
    } catch (e) {
      setMsg(String((e as Error).message));
    }
  };

  return (
    <>
      <section className="hero"><h1>Configurações</h1></section>
      <div className="two-col">
        <section className="panel">
          <h2>Fonte de dados</h2>
          <label>Idioma dos nomes
            <select value={s.lang} onChange={(e) => setS({ ...s, lang: e.target.value as Settings['lang'] })}>
              <option value="pt">Português</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>URL do backend Nest (opcional)
            <input placeholder="http://localhost:3000" value={s.apiUrl} onChange={(e) => setS({ ...s, apiUrl: e.target.value.trim() })} />
          </label>
          <p className="muted small">
            O site funciona sozinho no GitHub Pages. O backend só é necessário se a importação por UID for bloqueada pelo navegador (CORS)
            ou se o GitHub raw estiver fora do ar.
          </p>
          <div className="row">
            <button onClick={() => { setSettings(s); reload(true); setMsg('Configurações salvas.'); }}>Salvar</button>
            <button className="ghost" onClick={() => { remove(`gamedata.${s.lang}`); reload(true); }}>Atualizar dados do jogo</button>
          </div>
          {data && (
            <p className="muted small">
              {data.characters.length} personagens · {data.relicSets.length} sets · origem: {data.origin} ·
              atualizado em {new Date(data.fetchedAt).toLocaleString('pt-BR')}
            </p>
          )}
        </section>

        <section className="panel">
          <h2>Backup</h2>
          <p className="muted small">Exporte seus personagens e recomendações editadas para levar a outro navegador ou computador.</p>
          <div className="row">
            <button onClick={download}>Exportar JSON</button>
            <label className="link-btn file-btn">
              Importar JSON
              <input type="file" accept="application/json" onChange={(e) => upload(e.target.files?.[0])} hidden />
            </label>
          </div>
          <h2>Limpar dados</h2>
          <button className="ghost danger" onClick={() => {
            if (!confirm('Apagar personagens salvos e recomendações editadas deste navegador?')) return;
            ['myChars', 'customRecs', 'analyzerDraft'].forEach(remove);
            bump();
            setMsg('Dados locais apagados.');
          }}>Apagar meus dados locais</button>
        </section>
      </div>
      {msg && <div className="panel notice">{msg}</div>}
    </>
  );
}
