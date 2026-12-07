import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import type { Key } from '../lib/i18n';
import type { SavedCharacter } from '../lib/myChars';
import type { Recommendation } from '../lib/recommendations';
import { relicFit, subScore, weight } from '../lib/scoring';
import { fmtStat, SLOTS, statLabel, TARGETS } from '../lib/stats';
import { Bar, GradeBadge, SetBadge } from './ui';

/** Tabela de metas de end game, com comparação opcional com os atributos do personagem salvo. */
export function TargetsTable({ rec, mine }: { rec: Recommendation; mine?: SavedCharacter }) {
  const { t, lang } = useI18n();
  const rows = TARGETS.filter((x) => rec.targets[x.key] != null);
  if (!rows.length) return <p className="muted">{t('targets.none')}</p>;
  return (
    <table className="table">
      <thead>
        <tr><th>{t('targets.stat')}</th><th>{t('targets.goal')}</th>{mine && <><th>{t('targets.yours')}</th><th /></>}</tr>
      </thead>
      <tbody>
        {rows.map((x) => {
          const goal = rec.targets[x.key]!;
          const have = mine?.stats[x.key];
          const ok = have != null && have >= goal;
          const unit = x.percent ? '%' : '';
          return (
            <tr key={x.key}>
              <td>{statLabel(x.stat, lang)}</td>
              <td><b>{goal}{unit}</b></td>
              {mine && (
                <>
                  <td className={have == null ? 'muted' : ok ? 'good' : 'bad'}>
                    {have == null ? '—' : `${have.toFixed(x.percent || x.key === 'spd' ? 1 : 0)}${unit}`}
                  </td>
                  <td style={{ width: '30%' }}>
                    {have != null && <Bar value={have} max={goal} color={ok ? 'var(--good)' : 'var(--gold)'} />}
                    {have != null && !ok && <span className="small muted">{t('targets.missing', { n: `${(goal - have).toFixed(1)}${unit}` })}</span>}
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
  const { t, lang } = useI18n();
  const entries = SLOTS.map((s) => ({ slot: s, relic: mine.relics[s.key] })).filter((e) => e.relic);
  if (!entries.length) return <p className="muted">{t('relics.none')}</p>;
  const scores = entries.map((e) => subScore(rec, e.relic!).pct);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return (
    <>
      <p>{t('relics.avg')} <GradeBadge pct={avg} /> <b>{avg.toFixed(0)}%</b> <span className="muted small">{t('relics.avgHint')}</span></p>
      <div className="relic-cards">
        {entries.map(({ slot, relic }, i) => {
          const fit = relicFit(rec, relic!, slot.planar, hasRecSets);
          return (
            <div className="relic-card" key={slot.key}>
              <div className="relic-head">
                <b>{t(`slot.${slot.key}` as Key)}</b> <GradeBadge pct={scores[i]} />
              </div>
              {relic!.setId && setById.get(relic!.setId) && <SetBadge id={relic!.setId} />}
              <div className={`main ${fit.main === 0 ? 'bad' : ''}`}>{statLabel(relic!.main, lang)}{fit.main === 0 && ` ${t('relics.badMain')}`}</div>
              <ul className="subs">
                {relic!.subs.map((s) => (
                  <li key={s.key} className={weight(rec, s.key) >= 0.5 ? 'useful' : weight(rec, s.key) > 0 ? 'meh' : 'dead'}>
                    {statLabel(s.key, lang)} <span>{fmtStat(s.key, s.value)}</span>
                  </li>
                ))}
              </ul>
              {hasRecSets && fit.set === 0 && <div className="small muted">{t('relics.offSet')}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}
