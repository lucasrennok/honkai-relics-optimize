import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { img } from '../lib/gameData';
import { characterLinks } from '../lib/links';
import { getMyChars } from '../lib/myChars';
import { getRec, saveCustomRec, SOURCE_LABEL } from '../lib/recommendations';
import { weight } from '../lib/scoring';
import { SLOTS, statLabel, SUB_STATS, VARIABLE_SLOTS } from '../lib/stats';
import { CharAvatar, ElementTag, PathTag, SetBadge, Bar } from '../components/ui';
import { RelicScores, TargetsTable } from '../components/BuildCompare';
import RecEditor from '../components/RecEditor';

export default function CharacterDetailPage() {
  const { id = '' } = useParams();
  const { charById, rev, bump } = useData();
  const c = charById.get(id);
  const [relicOpt, setRelicOpt] = useState(0);
  const [ornOpt, setOrnOpt] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => { setRelicOpt(0); setOrnOpt(0); setEditing(false); }, [id]);

  const recInfo = useMemo(() => (c ? getRec(c) : null), [c, rev]);
  const mine = useMemo(() => getMyChars()[id], [id, rev]);
  if (!c || !recInfo) return <div className="panel">Personagem não encontrado. <Link to="/">Voltar</Link></div>;
  const { rec, source } = recInfo;

  const subPriority = SUB_STATS
    .filter((k) => !['HPDelta', 'AttackDelta', 'DefenceDelta'].includes(k))
    .map((k) => ({ k, w: weight(rec, k) }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.w - a.w);

  const chosenRelic = rec.relics[relicOpt];
  const chosenOrn = rec.ornaments[ornOpt];

  return (
    <>
      <section className="char-hero panel" style={{ backgroundImage: `url(${img(c.portrait)})` }}>
        <div className="char-hero-inner">
          <CharAvatar c={c} size={96} />
          <div>
            <h1>{c.name}</h1>
            <div className="tags">
              <span className="tag stars">{'★'.repeat(c.rarity)}</span>
              <PathTag path={c.path} />
              <ElementTag element={c.element} />
              <span className="tag">{rec.role}</span>
              <span className={`src src-${source}`}>{SOURCE_LABEL[source]}</span>
            </div>
            <div className="links">
              {characterLinks(c).map((l) => (
                <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="link-btn">{l.label} ↗</a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {source === 'generic' && (
        <div className="panel notice">
          Ainda não há build curada para {c.name}. Os pesos abaixo são uma estimativa pelo Caminho — confira os guias nos links acima
          e use <b>Editar recomendação</b> para salvar a build certa no seu navegador.
        </div>
      )}

      <div className="row end">
        {source === 'custom' && (
          <button className="ghost" onClick={() => { saveCustomRec(c.id, null); bump(); }}>Restaurar recomendação original</button>
        )}
        <button className="ghost" onClick={() => setEditing(!editing)}>{editing ? 'Fechar editor' : 'Editar recomendação'}</button>
        <Link className="link-btn" to={`/meus/${c.id}`}>{mine ? 'Editar meu personagem' : '+ Salvar meu personagem'}</Link>
      </div>

      {editing && (
        <RecEditor initial={rec} onCancel={() => setEditing(false)}
          onSave={(r) => { saveCustomRec(c.id, r); setEditing(false); bump(); }} />
      )}

      <div className="two-col">
        <section className="panel">
          <h2>Sets recomendados</h2>
          {rec.relics.length > 0 ? (
            <>
              <h4>Relíquias de Caverna</h4>
              <div className="options">
                {rec.relics.map((opt, i) => (
                  <button key={i} className={`opt ${i === relicOpt ? 'on' : ''}`} onClick={() => setRelicOpt(i)}>
                    {i === 0 ? 'Melhor (BiS)' : `Alternativa ${i}`} · {opt.length === 1 ? '4 peças' : '2+2'}
                  </button>
                ))}
              </div>
              {chosenRelic?.map((sid) => <SetBadge key={sid} id={sid} pieces={chosenRelic.length === 1 ? 4 : 2} showDesc />)}
            </>
          ) : <p className="muted">Sem sets de caverna definidos.</p>}

          {rec.ornaments.length > 0 && (
            <>
              <h4>Ornamentos Planares</h4>
              <div className="options">
                {rec.ornaments.map((_, i) => (
                  <button key={i} className={`opt ${i === ornOpt ? 'on' : ''}`} onClick={() => setOrnOpt(i)}>
                    {i === 0 ? 'Melhor (BiS)' : `Alternativa ${i}`}
                  </button>
                ))}
              </div>
              {chosenOrn && <SetBadge id={chosenOrn} pieces={2} showDesc />}
            </>
          )}
          {rec.notes && <p className="notes">💡 {rec.notes}</p>}
        </section>

        <section className="panel">
          <h2>Atributos principais</h2>
          <table className="table">
            <tbody>
              {SLOTS.map((s) => (
                <tr key={s.key}>
                  <td>{s.label}</td>
                  <td>
                    {VARIABLE_SLOTS.includes(s.key)
                      ? (rec.main[s.key] ?? []).map((k, i) => (
                          <span key={k}>{i > 0 && <span className="muted"> / </span>}<b className={i === 0 ? '' : 'alt'}>{statLabel(k)}</b></span>
                        ))
                      : <span className="muted">{s.key === 'head' ? 'PV (fixo)' : 'ATQ (fixo)'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Prioridade de substatus</h2>
          <div className="prio">
            {subPriority.map(({ k, w }) => (
              <div key={k} className="prio-row">
                <span>{statLabel(k)}</span>
                <Bar value={w} max={1} />
                <span className="muted small">{w.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>Metas para end game</h2>
        <p className="muted small">
          Valores de referência para Memória do Caos / Ficção Pura / Sombra Apocalíptica com a build completa (já contando cone de luz e traços).
          {mine ? ' Comparando com o seu personagem salvo.' : ' Salve seu personagem para comparar.'}
        </p>
        <TargetsTable rec={rec} mine={mine} />
      </section>

      {mine && (
        <section className="panel">
          <h2>Suas relíquias neste personagem</h2>
          <RelicScores rec={rec} mine={mine} hasRecSets={rec.relics.length > 0} />
        </section>
      )}
    </>
  );
}
