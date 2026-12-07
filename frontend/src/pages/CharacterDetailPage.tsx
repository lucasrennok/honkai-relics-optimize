import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import { img } from '../lib/gameData';
import { loc, type Key } from '../lib/i18n';
import { characterLinks } from '../lib/links';
import { getMyChars } from '../lib/myChars';
import { getRec, saveCustomRec } from '../lib/recommendations';
import { weight } from '../lib/scoring';
import { SLOTS, statLabel, SUB_STATS, VARIABLE_SLOTS } from '../lib/stats';
import { Bar, CharAvatar, CharChip, ElementTag, PathTag, SetBadge, useRoleLabel } from '../components/ui';
import { RelicScores, TargetsTable } from '../components/BuildCompare';
import RecEditor from '../components/RecEditor';

export default function CharacterDetailPage() {
  const { id = '' } = useParams();
  const { charById, lcById, rev, bump } = useData();
  const { t, lang } = useI18n();
  const roleLabel = useRoleLabel();
  const c = charById.get(id);
  const [relicOpt, setRelicOpt] = useState(0);
  const [ornOpt, setOrnOpt] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => { setRelicOpt(0); setOrnOpt(0); setEditing(false); }, [id]);

  const recInfo = useMemo(() => (c ? getRec(c) : null), [c, rev]);
  const mine = useMemo(() => getMyChars()[id], [id, rev]);
  if (!c || !recInfo) return <div className="panel">{t('common.notFound')} <Link to="/">{t('common.back')}</Link></div>;
  const { rec, source } = recInfo;

  // ordem: a da simulação do Fribbels (quando existe) e depois o peso
  const subPriority = SUB_STATS
    .filter((k) => !['HPDelta', 'AttackDelta', 'DefenceDelta'].includes(k))
    .map((k) => ({ k, w: weight(rec, k), p: rec.priority?.indexOf(k) ?? -1 }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.w - a.w || (a.p < 0 ? 99 : a.p) - (b.p < 0 ? 99 : b.p));

  const chosenRelic = rec.relics[relicOpt];
  const chosenOrn = rec.ornaments[ornOpt];
  const lc = rec.lightCone ? lcById.get(rec.lightCone) : undefined;
  const team = (rec.teammates ?? []).map((tid) => charById.get(tid)).filter(Boolean);
  const notes = loc(rec.notes, lang);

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
              <span className="tag">{roleLabel(rec.role)}</span>
              <span className={`src src-${source}`} title={t(`source.${source}.hint` as Key)}>{t(`source.${source}` as Key)}</span>
            </div>
            <div className="links">
              {characterLinks(c, rec.prydwenSlug).map((l) => (
                <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="link-btn">{l.label} ↗</a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {rec.relics.length === 0 && source !== 'custom' && (
        <div className="panel notice">{t('detail.genericNotice', { name: c.name })}</div>
      )}

      <div className="row end">
        {source === 'custom' && (
          <button className="ghost" onClick={() => { saveCustomRec(c.id, null); bump(); }}>{t('detail.restore')}</button>
        )}
        <button className="ghost" onClick={() => setEditing(!editing)}>{editing ? t('detail.closeEditor') : t('detail.edit')}</button>
        <Link className="link-btn" to={`/meus/${c.id}`}>{mine ? t('detail.editMine') : t('detail.saveMine')}</Link>
      </div>

      {editing && (
        <RecEditor charId={c.id} initial={rec} onCancel={() => setEditing(false)}
          onSave={(r) => { saveCustomRec(c.id, r); setEditing(false); bump(); }} />
      )}

      <div className="two-col">
        <section className="panel">
          <h2>{t('detail.sets')}</h2>
          {rec.relics.length > 0 ? (
            <>
              <h4>{t('detail.cavern')}</h4>
              <div className="options">
                {rec.relics.map((opt, i) => (
                  <button key={i} className={`opt ${i === relicOpt ? 'on' : ''}`} onClick={() => setRelicOpt(i)}>
                    {i === 0 ? t('detail.best') : t('detail.alt', { n: i })} · {opt.length === 1 ? t('detail.4pc') : '2+2'}
                    {rec.usage?.relics[i] != null && <span className="usage"> · {t('detail.usage', { n: rec.usage.relics[i]! })}</span>}
                  </button>
                ))}
              </div>
              {chosenRelic?.map((sid) => <SetBadge key={sid} id={sid} pieces={chosenRelic.length === 1 ? 4 : 2} showDesc />)}
            </>
          ) : <p className="muted">{t('detail.noCavern')}</p>}

          {rec.ornaments.length > 0 && (
            <>
              <h4>{t('detail.planar')}</h4>
              <div className="options">
                {rec.ornaments.map((_, i) => (
                  <button key={i} className={`opt ${i === ornOpt ? 'on' : ''}`} onClick={() => setOrnOpt(i)}>
                    {i === 0 ? t('detail.best') : t('detail.alt', { n: i })}
                    {rec.usage?.ornaments[i] != null && <span className="usage"> · {t('detail.usage', { n: rec.usage.ornaments[i]! })}</span>}
                  </button>
                ))}
              </div>
              {chosenOrn && <SetBadge id={chosenOrn} pieces={2} showDesc />}
            </>
          )}
          {rec.usage && (
            <p className="small muted">
              📊 {t('detail.usageInfo', { players: rec.usage.players.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US'), version: rec.usage.version ?? '?' })}{' '}
              <a href="https://github.com/LvlUrArti/MocStats" target="_blank" rel="noreferrer">MocStats</a>
            </p>
          )}
          {notes && <p className="notes">💡 {notes}</p>}

          {(lc || team.length > 0) && (
            <div className="extras">
              {lc && (
                <div>
                  <h4>{t('detail.lightCone')}</h4>
                  <div className="lc">
                    <img src={img(lc.icon)} alt="" />
                    <div><b>{lc.name}</b><div className="small muted">{'★'.repeat(lc.rarity)}</div></div>
                  </div>
                </div>
              )}
              {team.length > 0 && (
                <div>
                  <h4>{t('detail.team')}</h4>
                  <div className="chips">{team.map((m) => <CharChip key={m!.id} c={m!} />)}</div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="panel">
          <h2>{t('detail.mainStats')}</h2>
          <table className="table">
            <tbody>
              {SLOTS.map((s) => (
                <tr key={s.key}>
                  <td>{t(`slot.${s.key}` as Key)}</td>
                  <td>
                    {VARIABLE_SLOTS.includes(s.key)
                      ? (rec.main[s.key] ?? []).map((k, i) => (
                          <span key={k}>{i > 0 && <span className="muted"> / </span>}<b className={i === 0 ? '' : 'alt'}>{statLabel(k, lang)}</b></span>
                        ))
                      : <span className="muted">{s.key === 'head' ? t('detail.fixedHp') : t('detail.fixedAtk')}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>{t('detail.subPriority')}</h2>
          <div className="prio">
            {subPriority.map(({ k, w }) => (
              <div key={k} className="prio-row">
                <span>{statLabel(k, lang)}</span>
                <Bar value={w} max={1} />
                <span className="muted small">{w.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>{t('detail.targets')}</h2>
        <p className="muted small">
          {rec.targetsFromUsage && rec.usage
            ? t('detail.targetsUsage', { players: rec.usage.players.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US'), version: rec.usage.version ?? '?' })
            : t('detail.targetsInfo')}{' '}
          {rec.targetsEstimated && t('detail.targetsEstimated')}{' '}
          {mine ? t('detail.comparing') : t('detail.saveToCompare')}
        </p>
        <TargetsTable rec={rec} mine={mine} />
      </section>

      {mine && (
        <section className="panel">
          <h2>{t('detail.yourRelics')}</h2>
          <RelicScores rec={rec} mine={mine} hasRecSets={rec.relics.length > 0} />
        </section>
      )}
    </>
  );
}
