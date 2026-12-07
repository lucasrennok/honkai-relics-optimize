import { useMemo, useState } from 'react';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import type { Key } from '../lib/i18n';
import { getMyChars } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { classify, grade, relicFit, type Relic } from '../lib/scoring';
import { load, save } from '../lib/storage';
import { SLOTS } from '../lib/stats';
import { Bar, CharChip, emptyRelic, GradeBadge, RelicEditor, SetBadge } from '../components/ui';

const GOOD = 55; // nota mínima para considerar "boa para o personagem"
const isGeneric = (source: string, set: number) => source === 'generic' || set === 0.1;

export default function RelicAnalyzerPage() {
  const { data, setById, rev } = useData();
  const { t } = useI18n();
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
        const hasRecSets = planar ? rec.ornaments.length > 0 : rec.relics.length > 0;
        if (!withGeneric && !hasRecSets) return null;
        return { c, source, fit: relicFit(rec, relic, planar, hasRecSets) };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.fit.total - a.fit.total);
  }, [data, relic, planar, onlyMine, withGeneric, mine, rev]);

  const good = ranking.filter((r) => r.fit.total >= GOOD);
  const verdict = classify(good.length);
  const recommendedFor = relic.setId
    ? ranking.filter((r) => r.fit.set > 0 && r.fit.set !== 0.1).map((r) => r.c)
    : [];
  const ready = relic.subs.length > 0;

  return (
    <>
      <section className="hero">
        <h1>{t('an.title')}</h1>
        <p>{t('an.subtitle')}</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>{t('an.yourRelic')}</h2>
          <RelicEditor relic={relic} onChange={setRelic} />
          <p className="muted small">{t('an.tip')}</p>
          {relic.setId && setById.get(relic.setId) && <SetBadge id={relic.setId} showDesc />}
        </section>

        <section className="panel">
          <h2>{t('an.verdict')}</h2>
          {!ready ? (
            <p className="muted">{t('an.addSub')}</p>
          ) : (
            <>
              <div className={`verdict v-${verdict}`}>
                <span className="verdict-label">{t(`verdict.${verdict}` as Key)}</span>
                <span>{t(`verdict.${verdict}.text` as Key, { n: good.length, name: good[0]?.c.name ?? '' })}</span>
              </div>
              <p className="small muted">{t('an.threshold', { n: GOOD, extra: withGeneric ? t('an.withGeneric') : t('an.noGeneric') })}</p>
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
              <h4>{t('an.recommendedFor')}</h4>
              <div className="chips">{recommendedFor.map((c) => <CharChip key={c.id} c={c} />)}</div>
            </>
          )}
        </section>
      </div>

      {ready && (
        <section className="panel">
          <div className="row between">
            <h2>{t('an.best')}</h2>
            <div className="row">
              <label className="check">
                <input type="checkbox" checked={withGeneric} onChange={(e) => setWithGeneric(e.target.checked)} /> {t('an.includeGeneric')}
              </label>
              <label className="check">
                <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> {t('an.onlyMine')}
              </label>
            </div>
          </div>
          <table className="table rank">
            <thead>
              <tr><th>#</th><th>{t('an.character')}</th><th>{t('an.score')}</th><th>{t('an.subs')}</th><th>{t('an.main')}</th><th>{t('an.set')}</th></tr>
            </thead>
            <tbody>
              {(showAll ? ranking : ranking.slice(0, 15)).map(({ c, fit, source }, i) => (
                <tr key={c.id} className={isGeneric(source, fit.set) ? 'generic' : ''}>
                  <td>{i + 1}</td>
                  <td><CharChip c={c} extra={isGeneric(source, fit.set) ? <span className="small muted">{t('an.genericTag')}</span> : null} /></td>
                  <td className="score"><GradeBadge pct={fit.total} /> {fit.total.toFixed(0)} <Bar value={fit.total} /></td>
                  <td>{fit.sub.toFixed(0)}%</td>
                  <td className={fit.main === 0 ? 'bad' : fit.main === 1 ? 'good' : ''}>{fit.main === 0 ? '✗' : fit.main === 1 ? t('an.ideal') : t('an.altShort')}</td>
                  <td className={fit.set === 0 ? 'bad' : fit.set >= 0.9 ? 'good' : ''}>
                    {fit.set === 0 ? '✗' : fit.set === 0.1 ? '—' : fit.set === 0.8 ? '2+2' : fit.set === 1 ? '✓ BiS' : t('an.altShort')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {ranking.length > 15 && (
            <button className="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? t('an.showLess') : t('an.showAll', { n: ranking.length })}</button>
          )}
        </section>
      )}
    </>
  );
}
