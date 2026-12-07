import { useMemo, useState } from 'react';
import { useData } from '../DataContext';
import { getMyChars } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { classify, grade, relicFit, type Relic } from '../lib/scoring';
import { load, save } from '../lib/storage';
import { SLOTS } from '../lib/stats';
import { Bar, CharChip, emptyRelic, GradeBadge, RelicEditor, SetBadge } from '../components/ui';

const GOOD = 55; // nota mínima para considerar "boa para o personagem"

export default function RelicAnalyzerPage() {
  const { data, setById, rev } = useData();
  const [relic, setRelicState] = useState<Relic>(() => load('analyzerDraft', emptyRelic('body')));
  const [onlyMine, setOnlyMine] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [withGeneric, setWithGeneric] = useState(false);
  const setRelic = (r: Relic) => { setRelicState(r); save('analyzerDraft', r); };

  const planar = SLOTS.find((s) => s.key === relic.slot)!.planar;
  const mine = useMemo(() => getMyChars(), [rev]);

  const ranking = useMemo(() => {
    return (data?.characters ?? [])
      .filter((c) => !onlyMine || mine[c.id])
      .map((c) => {
        const { rec, source } = getRec(c);
        if (!withGeneric && source === 'generic') return null;
        const hasRecSets = planar ? rec.ornaments.length > 0 : rec.relics.length > 0;
        return { c, source, fit: relicFit(rec, relic, planar, hasRecSets) };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.fit.total - a.fit.total);
  }, [data, relic, planar, onlyMine, withGeneric, mine, rev]);

  const good = ranking.filter((r) => r.fit.total >= GOOD);
  const verdict = classify(good.length, good[0]?.c.name);
  const recommendedFor = relic.setId
    ? ranking.filter((r) => r.fit.set > 0 && r.source !== 'generic').map((r) => r.c)
    : [];
  const ready = relic.subs.length > 0;

  return (
    <>
      <section className="hero">
        <h1>Analisar relíquia</h1>
        <p>Monte uma relíquia com set, atributo principal e substatus para ver em quais personagens ela rende mais — e se é generalista ou específica.</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>Sua relíquia</h2>
          <RelicEditor relic={relic} onChange={setRelic} />
          <p className="muted small">Dica: digite os valores exatamente como aparecem no jogo. A nota considera uma relíquia +15.</p>
          {relic.setId && setById.get(relic.setId) && <SetBadge id={relic.setId} showDesc />}
        </section>

        <section className="panel">
          <h2>Veredito</h2>
          {!ready ? (
            <p className="muted">Adicione pelo menos um substatus.</p>
          ) : (
            <>
              <div className={`verdict v-${verdict.kind}`}>
                <span className="verdict-label">{verdict.label}</span>
                <span>{verdict.text}</span>
              </div>
              <p className="small muted">Considerando nota ≥ {GOOD} (substatus × atributo principal × set){withGeneric ? ', incluindo builds genéricas' : ', só personagens com build curada ou editada'}.</p>
              <div className="dist">
                {(['S', 'A', 'B', 'C', 'D'] as const).map((g) => {
                  const n = ranking.filter((r) => grade(r.fit.total) === g).length;
                  return (
                    <div key={g} className="dist-col">
                      <div className="dist-bar" style={{ height: `${(n / Math.max(1, ranking.length)) * 120}px` }} />
                      <span className={`grade g-${g}`}>{g}</span>
                      <span className="small muted">{n}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {recommendedFor.length > 0 && (
            <>
              <h4>Set recomendado para</h4>
              <div className="chips">{recommendedFor.map((c) => <CharChip key={c.id} c={c} />)}</div>
            </>
          )}
        </section>
      </div>

      {ready && (
        <section className="panel">
          <div className="row between">
            <h2>Melhores personagens para esta relíquia</h2>
            <div className="row">
              <label className="check">
                <input type="checkbox" checked={withGeneric} onChange={(e) => setWithGeneric(e.target.checked)} /> Incluir builds genéricas
              </label>
              <label className="check">
                <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Só meus personagens
              </label>
            </div>
          </div>
          <table className="table rank">
            <thead>
              <tr><th>#</th><th>Personagem</th><th>Nota</th><th>Substatus</th><th>Principal</th><th>Set</th></tr>
            </thead>
            <tbody>
              {(showAll ? ranking : ranking.slice(0, 15)).map(({ c, fit, source }, i) => (
                <tr key={c.id} className={source === 'generic' ? 'generic' : ''}>
                  <td>{i + 1}</td>
                  <td><CharChip c={c} extra={source === 'generic' ? <span className="small muted">(genérica)</span> : null} /></td>
                  <td className="score"><GradeBadge pct={fit.total} /> {fit.total.toFixed(0)} <Bar value={fit.total} /></td>
                  <td>{fit.sub.toFixed(0)}%</td>
                  <td className={fit.main === 0 ? 'bad' : fit.main === 1 ? 'good' : ''}>{fit.main === 0 ? '✗' : fit.main === 1 ? '✓ ideal' : '✓ alt.'}</td>
                  <td className={fit.set === 0 ? 'bad' : fit.set >= 0.9 ? 'good' : ''}>
                    {fit.set === 0 ? '✗' : fit.set === 0.1 ? '—' : fit.set === 0.8 ? '2pç' : fit.set === 1 ? '✓ BiS' : '✓ alt.'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {ranking.length > 15 && (
            <button className="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? 'Mostrar menos' : `Mostrar todos (${ranking.length})`}</button>
          )}
        </section>
      )}
    </>
  );
}
