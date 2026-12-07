import { useData } from '../DataContext';
import type { SavedCharacter } from '../lib/myChars';
import type { Recommendation } from '../lib/recommendations';
import { relicFit, subScore, weight } from '../lib/scoring';
import { fmtStat, SLOTS, statLabel, TARGETS } from '../lib/stats';
import { Bar, GradeBadge, SetBadge } from './ui';

/** Tabela de metas de end game, com comparação opcional com os atributos do personagem salvo. */
export function TargetsTable({ rec, mine }: { rec: Recommendation; mine?: SavedCharacter }) {
  const rows = TARGETS.filter((t) => rec.targets[t.key] != null);
  if (!rows.length) return <p className="muted">Sem metas definidas para este personagem.</p>;
  return (
    <table className="table">
      <thead>
        <tr><th>Atributo</th><th>Meta</th>{mine && <><th>Seu</th><th /></>}</tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const goal = rec.targets[t.key]!;
          const have = mine?.stats[t.key];
          const ok = have != null && have >= goal;
          return (
            <tr key={t.key}>
              <td>{t.label}</td>
              <td><b>{goal}{t.percent ? '%' : ''}</b></td>
              {mine && (
                <>
                  <td className={have == null ? 'muted' : ok ? 'good' : 'bad'}>
                    {have == null ? '—' : `${have.toFixed(t.percent || t.key === 'spd' ? 1 : 0)}${t.percent ? '%' : ''}`}
                  </td>
                  <td style={{ width: '30%' }}>
                    {have != null && <Bar value={have} max={goal} color={ok ? 'var(--good)' : 'var(--gold)'} />}
                    {have != null && !ok && <span className="small muted">faltam {(goal - have).toFixed(1)}{t.percent ? '%' : ''}</span>}
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Nota de cada relíquia equipada no personagem salvo. */
export function RelicScores({ rec, mine, hasRecSets }: { rec: Recommendation; mine: SavedCharacter; hasRecSets: boolean }) {
  const { setById } = useData();
  const entries = SLOTS.map((s) => ({ slot: s, relic: mine.relics[s.key] })).filter((e) => e.relic);
  if (!entries.length) return <p className="muted">Nenhuma relíquia cadastrada.</p>;
  const scores = entries.map((e) => subScore(rec, e.relic!).pct);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return (
    <>
      <p>Nota média dos substatus: <GradeBadge pct={avg} /> <b>{avg.toFixed(0)}%</b> <span className="muted small">(100% = relíquia +15 perfeita para este personagem)</span></p>
      <div className="relic-cards">
        {entries.map(({ slot, relic }, i) => {
          const fit = relicFit(rec, relic!, slot.planar, hasRecSets);
          return (
            <div className="relic-card" key={slot.key}>
              <div className="relic-head">
                <b>{slot.label}</b> <GradeBadge pct={scores[i]} />
              </div>
              {relic!.setId && setById.get(relic!.setId) && <SetBadge id={relic!.setId} />}
              <div className={`main ${fit.main === 0 ? 'bad' : ''}`}>{statLabel(relic!.main)}{fit.main === 0 && ' ✗ não recomendado'}</div>
              <ul className="subs">
                {relic!.subs.map((s) => (
                  <li key={s.key} className={weight(rec, s.key) >= 0.5 ? 'useful' : weight(rec, s.key) > 0 ? 'meh' : 'dead'}>
                    {statLabel(s.key)} <span>{fmtStat(s.key, s.value)}</span>
                  </li>
                ))}
              </ul>
              {hasRecSets && fit.set === 0 && <div className="small muted">Set fora da recomendação</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}
