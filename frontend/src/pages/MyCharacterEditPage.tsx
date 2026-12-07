import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import type { Key } from '../lib/i18n';
import { deleteMyChar, getMyChars, saveMyChar, type SavedCharacter } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { SLOTS, statLabel, TARGETS } from '../lib/stats';
import { CharAvatar, emptyRelic, RelicEditor } from '../components/ui';
import { RelicScores, TargetsTable } from '../components/BuildCompare';

export default function MyCharacterEditPage() {
  const { id = '' } = useParams();
  const { charById, bump } = useData();
  const nav = useNavigate();
  const { t, lang } = useI18n();
  const c = charById.get(id);
  const [m, setM] = useState<SavedCharacter>(
    () => getMyChars()[id] ?? { charId: id, relics: {}, stats: {}, source: 'manual', updatedAt: Date.now() },
  );
  const [saved, setSaved] = useState(false);
  if (!c) return <div className="panel">{t('common.notFound')} <Link to="/meus">{t('common.back')}</Link></div>;
  const { rec } = getRec(c);
  const up = (patch: Partial<SavedCharacter>) => { setM({ ...m, ...patch }); setSaved(false); };

  return (
    <>
      <section className="panel char-hero-inner">
        <CharAvatar c={c} size={72} />
        <div>
          <h1>{c.name}</h1>
          <p className="muted small">
            {m.source === 'uid' ? t('edit.fromUid', { uid: m.uid ?? '' }) : t('edit.manual')}
          </p>
        </div>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>{t('edit.info')}</h2>
          <div className="targets-edit">
            <label>{t('edit.level')}<input type="number" min={1} max={80} value={m.level ?? ''} onChange={(e) => up({ level: Number(e.target.value) || undefined })} /></label>
            <label>Eidolon<input type="number" min={0} max={6} value={m.eidolon ?? ''} onChange={(e) => up({ eidolon: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
            <label className="wide">{t('edit.lightCone')}<input value={m.lightCone ?? ''} onChange={(e) => up({ lightCone: e.target.value })} /></label>
          </div>
          <h2>{t('edit.finalStats')}</h2>
          <div className="targets-edit">
            {TARGETS.map((x) => (
              <label key={x.key}>{statLabel(x.stat, lang)}{x.percent ? ' (%)' : ''}
                <input type="number" step="0.1" value={m.stats[x.key] ?? ''} placeholder={rec.targets[x.key] != null ? t('edit.goal', { n: rec.targets[x.key]! }) : ''}
                  onChange={(e) => up({ stats: { ...m.stats, [x.key]: e.target.value === '' ? undefined : Number(e.target.value) } })} />
              </label>
            ))}
          </div>
        </section>

        <section className="panel">
          <h2>{t('edit.compare')}</h2>
          <TargetsTable rec={rec} mine={m} />
        </section>
      </div>

      <section className="panel">
        <h2>{t('edit.equipped')}</h2>
        <div className="relic-edit-grid">
          {SLOTS.map((s) => {
            const r = m.relics[s.key];
            return (
              <div key={s.key} className="relic-slot">
                <div className="row between">
                  <h4>{t(`slot.${s.key}` as Key)}</h4>
                  {r
                    ? <button className="ghost" onClick={() => { const next = { ...m.relics }; delete next[s.key]; up({ relics: next }); }}>{t('common.remove')}</button>
                    : <button className="ghost" onClick={() => up({ relics: { ...m.relics, [s.key]: emptyRelic(s.key) } })}>{t('common.add')}</button>}
                </div>
                {r && <RelicEditor lockSlot relic={r} onChange={(nr) => up({ relics: { ...m.relics, [s.key]: nr } })} />}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>{t('edit.rating')}</h2>
        <RelicScores rec={rec} mine={m} hasRecSets={rec.relics.length > 0} />
      </section>

      <div className="row end sticky-actions">
        <button className="ghost danger" onClick={() => { deleteMyChar(id); bump(); nav('/meus'); }}>{t('edit.delete')}</button>
        <Link className="link-btn" to={`/personagem/${id}`}>{t('edit.viewBuild')}</Link>
        <button onClick={() => { saveMyChar(m); bump(); setSaved(true); }}>{saved ? t('common.saved') : t('common.save')}</button>
      </div>
    </>
  );
}
