import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { deleteMyChar, getMyChars, saveMyChar, type SavedCharacter } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { SLOTS, TARGETS } from '../lib/stats';
import { CharAvatar, emptyRelic, RelicEditor } from '../components/ui';
import { RelicScores, TargetsTable } from '../components/BuildCompare';

export default function MyCharacterEditPage() {
  const { id = '' } = useParams();
  const { charById, bump } = useData();
  const nav = useNavigate();
  const c = charById.get(id);
  const [m, setM] = useState<SavedCharacter>(
    () => getMyChars()[id] ?? { charId: id, relics: {}, stats: {}, source: 'manual', updatedAt: Date.now() },
  );
  const [saved, setSaved] = useState(false);
  if (!c) return <div className="panel">Personagem não encontrado. <Link to="/meus">Voltar</Link></div>;
  const { rec } = getRec(c);
  const up = (patch: Partial<SavedCharacter>) => { setM({ ...m, ...patch }); setSaved(false); };

  return (
    <>
      <section className="panel char-hero-inner">
        <CharAvatar c={c} size={72} />
        <div>
          <h1>{c.name}</h1>
          <p className="muted small">
            {m.source === 'uid' ? `Importado da UID ${m.uid}. Reimportar substitui estes dados.` : 'Cadastro manual.'}
          </p>
        </div>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>Informações</h2>
          <div className="targets-edit">
            <label>Nível<input type="number" min={1} max={80} value={m.level ?? ''} onChange={(e) => up({ level: Number(e.target.value) || undefined })} /></label>
            <label>Eidolon<input type="number" min={0} max={6} value={m.eidolon ?? ''} onChange={(e) => up({ eidolon: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
            <label className="wide">Cone de Luz<input value={m.lightCone ?? ''} onChange={(e) => up({ lightCone: e.target.value })} /></label>
          </div>
          <h2>Atributos finais (tela do personagem)</h2>
          <div className="targets-edit">
            {TARGETS.map((t) => (
              <label key={t.key}>{t.label}{t.percent ? ' (%)' : ''}
                <input type="number" step="0.1" value={m.stats[t.key] ?? ''} placeholder={rec.targets[t.key] != null ? `meta ${rec.targets[t.key]}` : ''}
                  onChange={(e) => up({ stats: { ...m.stats, [t.key]: e.target.value === '' ? undefined : Number(e.target.value) } })} />
              </label>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>Comparação com a meta</h2>
          <TargetsTable rec={rec} mine={m} />
        </section>
      </div>

      <section className="panel">
        <h2>Relíquias equipadas</h2>
        <div className="relic-edit-grid">
          {SLOTS.map((s) => {
            const r = m.relics[s.key];
            return (
              <div key={s.key} className="relic-slot">
                <div className="row between">
                  <h4>{s.label}</h4>
                  {r
                    ? <button className="ghost" onClick={() => { const next = { ...m.relics }; delete next[s.key]; up({ relics: next }); }}>remover</button>
                    : <button className="ghost" onClick={() => up({ relics: { ...m.relics, [s.key]: emptyRelic(s.key) } })}>+ adicionar</button>}
                </div>
                {r && <RelicEditor lockSlot relic={r} onChange={(nr) => up({ relics: { ...m.relics, [s.key]: nr } })} />}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Avaliação das relíquias</h2>
        <RelicScores rec={rec} mine={m} hasRecSets={rec.relics.length > 0} />
      </section>

      <div className="row end sticky-actions">
        <button className="ghost danger" onClick={() => { deleteMyChar(id); bump(); nav('/meus'); }}>Excluir</button>
        <Link className="link-btn" to={`/personagem/${id}`}>Ver build recomendada</Link>
        <button onClick={() => { saveMyChar(m); bump(); setSaved(true); }}>{saved ? '✓ Salvo' : 'Salvar no navegador'}</button>
      </div>
    </>
  );
}
