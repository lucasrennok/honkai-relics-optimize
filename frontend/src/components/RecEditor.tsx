import { useState } from 'react';
import { useI18n } from '../I18nContext';
import type { Key } from '../lib/i18n';
import { loc } from '../lib/i18n';
import { ROLES, type Recommendation } from '../lib/recommendations';
import { MAIN_STATS, statLabel, SUB_STATS, TARGETS, VARIABLE_SLOTS, type SlotKey } from '../lib/stats';
import { SetSelect, useRoleLabel } from './ui';

/** Editor da recomendação de um personagem (salvo no navegador). */
export default function RecEditor({ charId, initial, onSave, onCancel }: {
  charId: string;
  initial: Recommendation;
  onSave: (r: Recommendation) => void;
  onCancel: () => void;
}) {
  const { t, lang } = useI18n();
  const roleLabel = useRoleLabel();
  const [r, setR] = useState<Recommendation>(() => ({
    ...structuredClone(initial),
    notes: loc(initial.notes, lang),
    targetsEstimated: false,
  }));
  const up = (patch: Partial<Recommendation>) => setR({ ...r, ...patch });
  const [copied, setCopied] = useState(false);

  // gera a entrada pronta para colar em shared/recommendations.json (marcada como conferida no Prydwen)
  const copyJson = async () => {
    const clean = {
      ref: 'prydwen',
      role: r.role,
      relics: r.relics.map((o) => o.filter(Boolean)).filter((o) => o.length),
      ornaments: r.ornaments.filter(Boolean),
      main: r.main,
      subs: Object.fromEntries(Object.entries(r.subs).filter(([, v]) => v > 0)),
      targets: Object.fromEntries(Object.entries(r.targets).filter(([, v]) => v != null)),
      ...(typeof r.notes === 'string' && r.notes ? { notes: { pt: r.notes, en: r.notes } } : {}),
    };
    await navigator.clipboard.writeText(`"${charId}": ${JSON.stringify(clean, null, 1)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleMain = (slot: SlotKey, k: string) => {
    const cur = r.main[slot] ?? [];
    up({ main: { ...r.main, [slot]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } });
  };

  return (
    <div className="panel rec-editor">
      <h3>{t('editor.title')}</h3>
      <label>{t('editor.role')}
        <select value={r.role} onChange={(e) => up({ role: e.target.value })}>
          {!(ROLES as readonly string[]).includes(r.role) && <option value={r.role}>{r.role}</option>}
          {ROLES.map((k) => <option key={k} value={k}>{roleLabel(k)}</option>)}
        </select>
      </label>

      <h4>{t('editor.cavern')}</h4>
      {r.relics.map((opt, i) => (
        <div className="row" key={i}>
          <SetSelect planar={false} value={opt[0] ?? ''} onChange={(v) => up({ relics: r.relics.map((o, j) => (j === i ? [v, ...o.slice(1)] : o)) })} />
          <SetSelect planar={false} value={opt[1] ?? ''} onChange={(v) => up({ relics: r.relics.map((o, j) => (j === i ? (v ? [o[0], v] : [o[0]]) : o)) })} />
          <span className="muted small">{opt.length > 1 ? '2+2' : t('detail.4pc')}</span>
          <button className="ghost" onClick={() => up({ relics: r.relics.filter((_, j) => j !== i) })}>{t('common.remove')}</button>
        </div>
      ))}
      <button className="ghost" onClick={() => up({ relics: [...r.relics, ['']] })}>{t('editor.addSet')}</button>

      <h4>{t('editor.planar')}</h4>
      {r.ornaments.map((id, i) => (
        <div className="row" key={i}>
          <SetSelect planar value={id} onChange={(v) => up({ ornaments: r.ornaments.map((o, j) => (j === i ? v : o)) })} />
          <button className="ghost" onClick={() => up({ ornaments: r.ornaments.filter((_, j) => j !== i) })}>{t('common.remove')}</button>
        </div>
      ))}
      <button className="ghost" onClick={() => up({ ornaments: [...r.ornaments, ''] })}>{t('editor.addPlanar')}</button>

      <h4>{t('editor.mains')}</h4>
      {VARIABLE_SLOTS.map((slot) => (
        <div key={slot} className="main-toggle">
          <b>{t(`slot.${slot}` as Key)}:</b>
          {MAIN_STATS[slot].map((k) => (
            <label key={k} className="check">
              <input type="checkbox" checked={(r.main[slot] ?? []).includes(k)} onChange={() => toggleMain(slot, k)} /> {statLabel(k, lang)}
            </label>
          ))}
        </div>
      ))}

      <h4>{t('editor.weights')}</h4>
      <div className="weights">
        {SUB_STATS.filter((k) => !['HPDelta', 'AttackDelta', 'DefenceDelta'].includes(k)).map((k) => (
          <label key={k}>
            <span>{statLabel(k, lang)}</span>
            <input type="range" min={0} max={1} step={0.05} value={r.subs[k] ?? 0}
              onChange={(e) => up({ subs: { ...r.subs, [k]: Number(e.target.value) } })} />
            <span className="w">{(r.subs[k] ?? 0).toFixed(2)}</span>
          </label>
        ))}
      </div>

      <h4>{t('editor.targets')}</h4>
      <div className="targets-edit">
        {TARGETS.map((x) => (
          <label key={x.key}>{statLabel(x.stat, lang)}{x.percent ? ' (%)' : ''}
            <input type="number" value={r.targets[x.key] ?? ''} placeholder="—"
              onChange={(e) => up({ targets: { ...r.targets, [x.key]: e.target.value === '' ? undefined : Number(e.target.value) } })} />
          </label>
        ))}
      </div>

      <label>{t('editor.notes')}
        <textarea rows={2} value={typeof r.notes === 'string' ? r.notes : ''} onChange={(e) => up({ notes: e.target.value })} />
      </label>

      <p className="muted small">{t('editor.copyHint')}</p>
      <div className="row end">
        <button className="ghost" onClick={copyJson}>{copied ? t('editor.copied') : t('editor.copyJson')}</button>
        <button className="ghost" onClick={onCancel}>{t('common.cancel')}</button>
        <button onClick={() => onSave({
          ...r,
          relics: r.relics.map((o) => o.filter(Boolean)).filter((o) => o.length),
          ornaments: r.ornaments.filter(Boolean),
        })}>{t('common.save')}</button>
      </div>
    </div>
  );
}
