import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../DataContext';
import { importByUid, type ImportResult } from '../lib/mihomo';
import { getMyChars, saveMyChar } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { subScore } from '../lib/scoring';
import { load, save } from '../lib/storage';
import { TARGETS } from '../lib/stats';
import { CharAvatar, GradeBadge } from '../components/ui';

export default function MyCharactersPage() {
  const { data, charById, rev, bump } = useData();
  const nav = useNavigate();
  const [uid, setUid] = useState(() => load('lastUid', ''));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [pick, setPick] = useState('');
  const mine = useMemo(() => Object.values(getMyChars()).sort((a, b) => b.updatedAt - a.updatedAt), [rev]);

  async function doImport() {
    setBusy(true); setMsg(null); setPreview(null);
    try {
      const res = await importByUid(uid.trim());
      save('lastUid', uid.trim());
      setPreview(res);
      if (!res.characters.length) setMsg('Nenhum personagem na vitrine. No jogo, coloque personagens na vitrine do perfil e ative “mostrar detalhes”.');
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  function confirmImport() {
    preview?.characters.forEach((c) => saveMyChar(c));
    setMsg(`${preview?.characters.length} personagem(ns) de ${preview?.player.nickname} salvos no navegador.`);
    setPreview(null);
    bump();
  }

  return (
    <>
      <section className="hero">
        <h1>Meus personagens</h1>
        <p>Tudo aqui fica salvo no cache (localStorage) do seu navegador — ninguém mais vê. Importe pela UID ou cadastre manualmente.</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>Importar pela UID</h2>
          <p className="muted small">Lê os personagens da vitrine do seu perfil no jogo (via Mihomo API).</p>
          <div className="row">
            <input placeholder="Ex.: 700000000" value={uid} onChange={(e) => setUid(e.target.value.replace(/\D/g, ''))} maxLength={10} />
            <button disabled={busy || uid.length < 9} onClick={doImport}>{busy ? 'Buscando…' : 'Buscar'}</button>
          </div>
          {preview && (
            <div className="import-preview">
              <p><b>{preview.player.nickname}</b> · Nível de Desbravamento {preview.player.level}</p>
              <div className="chips">
                {preview.characters.map((c) => {
                  const ch = charById.get(c.charId);
                  return ch ? <span key={c.charId} className="chip"><CharAvatar c={ch} size={36} /> {ch.name}</span> : null;
                })}
              </div>
              <button onClick={confirmImport}>Salvar estes personagens</button>
            </div>
          )}
          {msg && <p className="notice">{msg}</p>}
        </section>

        <section className="panel">
          <h2>Cadastrar manualmente</h2>
          <div className="row">
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">— escolha o personagem —</option>
              {data?.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button disabled={!pick} onClick={() => nav(`/meus/${pick}`)}>Cadastrar</button>
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>Salvos ({mine.length})</h2>
        {!mine.length && <p className="muted">Nenhum personagem salvo ainda.</p>}
        <div className="char-grid">
          {mine.map((m) => {
            const c = charById.get(m.charId);
            if (!c) return null;
            const { rec } = getRec(c);
            const relics = Object.values(m.relics);
            const avg = relics.length ? relics.reduce((a, r) => a + subScore(rec, r!).pct, 0) / relics.length : 0;
            const tgts = TARGETS.filter((t) => rec.targets[t.key] != null);
            const met = tgts.filter((t) => (m.stats[t.key] ?? -1) >= rec.targets[t.key]!).length;
            return (
              <div key={m.charId} className="char-card">
                <CharAvatar c={c} size={72} />
                <div className="char-card-body">
                  <div className="char-card-name">{c.name} {m.eidolon != null && <span className="muted small">E{m.eidolon}</span>}</div>
                  {m.lightCone && <div className="muted small">{m.lightCone}</div>}
                  <div className="small">Relíquias: {relics.length ? <><GradeBadge pct={avg} /> {avg.toFixed(0)}%</> : '—'}</div>
                  <div className="small">Metas atingidas: <b>{met}/{tgts.length}</b></div>
                  <div className="row">
                    <Link to={`/personagem/${c.id}`} className="link-btn">Ver build</Link>
                    <Link to={`/meus/${c.id}`} className="link-btn">Editar</Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
