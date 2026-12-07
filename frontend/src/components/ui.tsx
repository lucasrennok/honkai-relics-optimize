import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import { ELEMENTS, img, PATH_ICON, PATHS, type Character } from '../lib/gameData';
import type { Key } from '../lib/i18n';
import { ROLES } from '../lib/recommendations';
import { grade, type Relic } from '../lib/scoring';
import { MAIN_STATS, maxSubValue, rollsUsed, SLOTS, statLabel, STATS, SUB_STATS, UPGRADES, type SlotKey } from '../lib/stats';

/** Nome da função traduzido (ou o texto livre que o usuário digitou). */
export function useRoleLabel() {
  const { t } = useI18n();
  return (role: string) => ((ROLES as readonly string[]).includes(role) ? t(`role.${role}` as Key) : role);
}

export function CharAvatar({ c, size = 56 }: { c: Character; size?: number }) {
  return (
    <span className={`avatar r${c.rarity}`} style={{ width: size, height: size }}>
      <img src={img(c.icon)} alt={c.name} loading="lazy" />
      <img className="avatar-el" src={img(`icon/element/${c.element}.png`)} alt={c.element} />
    </span>
  );
}

export function CharChip({ c, to = true, extra }: { c: Character; to?: boolean; extra?: React.ReactNode }) {
  const body = (
    <>
      <CharAvatar c={c} size={36} />
      <span className="chip-name">{c.name}</span>
      {extra}
    </>
  );
  return to ? <Link className="chip" to={`/personagem/${c.id}`}>{body}</Link> : <span className="chip">{body}</span>;
}

export function PathTag({ path }: { path: string }) {
  const { lang } = useI18n();
  return (
    <span className="tag">
      <img src={img(`icon/path/${PATH_ICON[path]}Small.png`)} alt="" /> {PATHS[path]?.[lang] ?? path}
    </span>
  );
}

export function ElementTag({ element }: { element: string }) {
  const { lang } = useI18n();
  const e = ELEMENTS[element];
  return (
    <span className="tag" style={{ color: e?.color }}>
      <img src={img(`icon/element/${element}.png`)} alt="" /> {e?.label[lang] ?? element}
    </span>
  );
}

export function SetBadge({ id, pieces, showDesc = false }: { id: string; pieces?: number; showDesc?: boolean }) {
  const { setById } = useData();
  const { lang } = useI18n();
  const s = setById.get(id);
  const pc = lang === 'pt' ? 'pç' : 'pc';
  if (!s) return <span className="set-badge">Set {id}</span>;
  return (
    <div className="set-badge" title={s.desc.join('\n')}>
      <img src={img(s.icon)} alt="" />
      <div>
        <div className="set-name">{pieces ? <b className="pieces">{pieces}{pc}</b> : null} {s.name}</div>
        {showDesc && (
          <ul className="set-desc">
            {s.desc.map((d, i) => (pieces === 2 && i > 0 ? null : <li key={i}><b>{i === 0 ? 2 : 4}{pc}:</b> {d}</li>))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function GradeBadge({ pct }: { pct: number }) {
  const g = grade(pct);
  return <span className={`grade g-${g}`}>{g}</span>;
}

export function Bar({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  return (
    <div className="bar">
      <div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} />
    </div>
  );
}

export function SetSelect({ value, onChange, planar }: { value: string; onChange: (v: string) => void; planar?: boolean }) {
  const { data } = useData();
  const { t } = useI18n();
  const sets = (data?.relicSets ?? []).filter((s) => planar === undefined || s.planar === planar);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('common.chooseSet')}</option>
      {sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}

/** Seletor de set com as imagens das relíquias em grade (com busca pelo nome). */
export function SetPicker({ value, onChange, planar }: { value: string; onChange: (v: string) => void; planar: boolean }) {
  const { data, setById } = useData();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const cur = setById.get(value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const term = q.trim().toLowerCase();
  const sets = (data?.relicSets ?? [])
    .filter((s) => s.planar === planar)
    .filter((s) => !term || s.name.toLowerCase().includes(term) || s.nameEn.toLowerCase().includes(term))
    .sort((a, b) => Number(b.id) - Number(a.id)); // mais novos primeiro

  return (
    <div className="set-picker" ref={ref}>
      <button type="button" className="set-picker-btn" onClick={() => setOpen(!open)}>
        {cur ? <><img src={img(cur.icon)} alt="" /> <span>{cur.name}</span></> : <span className="muted">{t('an.pickSet')}</span>}
        <span className="caret">▾</span>
      </button>
      {open && (
        <div className="set-pop">
          <input autoFocus placeholder={t('an.searchSet')} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="set-grid">
            {sets.map((s) => (
              <button type="button" key={s.id} className={`set-cell ${s.id === value ? 'on' : ''}`} title={`${s.name}\n\n${s.desc.join('\n')}`}
                onClick={() => { onChange(s.id); setOpen(false); setQ(''); }}>
                <img src={img(s.icon)} alt="" loading="lazy" />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function emptyRelic(slot: SlotKey): Relic {
  return { setId: '', slot, main: MAIN_STATS[slot][0], subs: [] };
}

/** Editor de uma relíquia: set, principal e até 4 substatus com valores. */
export function RelicEditor({ relic, onChange, lockSlot }: { relic: Relic; onChange: (r: Relic) => void; lockSlot?: boolean }) {
  const { t, lang } = useI18n();
  const planar = SLOTS.find((s) => s.key === relic.slot)!.planar;
  const subs = [...relic.subs];
  while (subs.length < 4) subs.push({ key: '', value: 0 });
  const usedKeys = new Set([relic.main, ...subs.map((s) => s.key)]);

  const filled = subs.filter((s) => s.key);
  const used = rollsUsed(filled);
  // maior valor possível para o substatus i, dado quantas melhorias os outros já gastaram
  const maxFor = (i: number) => {
    const s = subs[i];
    if (!s.key) return 0;
    const others = rollsUsed(subs.filter((x, j) => j !== i && x.key));
    return maxSubValue(s.key, Math.max(0, UPGRADES - others));
  };

  const setSub = (i: number, patch: Partial<{ key: string; value: number }>) => {
    const next = subs.map((s, j) => (j === i ? { ...s, ...patch } : s));
    if (patch.value != null && next[i].key) {
      const max = (() => {
        const others = rollsUsed(next.filter((x, j) => j !== i && x.key));
        return maxSubValue(next[i].key, Math.max(0, UPGRADES - others));
      })();
      next[i] = { ...next[i], value: Math.min(Math.max(0, patch.value), max) };
    }
    onChange({ ...relic, subs: next.filter((s) => s.key) });
  };

  return (
    <div className="relic-editor">
      <div className="row">
        {!lockSlot && (
          <label>{t('an.piece')}
            <select
              value={relic.slot}
              onChange={(e) => {
                const slot = e.target.value as SlotKey;
                const nowPlanar = SLOTS.find((s) => s.key === slot)!.planar;
                onChange({ ...relic, slot, main: MAIN_STATS[slot][0], setId: nowPlanar === planar ? relic.setId : '' });
              }}
            >
              {SLOTS.map((s) => <option key={s.key} value={s.key}>{t(`slot.${s.key}` as Key)}</option>)}
            </select>
          </label>
        )}
        <label>{t('an.set')}
          <SetPicker value={relic.setId} planar={planar} onChange={(setId) => onChange({ ...relic, setId })} />
        </label>
        <label>{t('an.main')}
          <select value={relic.main} onChange={(e) => onChange({ ...relic, main: e.target.value, subs: relic.subs.filter((s) => s.key !== e.target.value) })}>
            {MAIN_STATS[relic.slot].map((k) => <option key={k} value={k}>{statLabel(k, lang)}</option>)}
          </select>
        </label>
      </div>
      <div className="subs-grid">
        {subs.map((s, i) => (
          <div className="sub-row" key={i}>
            <select value={s.key} onChange={(e) => setSub(i, { key: e.target.value, value: e.target.value ? STATS[e.target.value].subMax ?? 0 : 0 })}>
              <option value="">{t('common.substat', { n: i + 1 })}</option>
              {SUB_STATS.filter((k) => k === s.key || !usedKeys.has(k)).map((k) => (
                <option key={k} value={k}>{statLabel(k, lang)}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.1"
              min={0}
              max={s.key ? maxFor(i) : undefined}
              disabled={!s.key}
              title={s.key ? t('an.maxHint', { n: maxFor(i) }) : ''}
              value={s.key ? Number(s.value.toFixed(2)) : ''}
              onChange={(e) => setSub(i, { value: Number(e.target.value) })}
            />
            <span className="unit">{s.key && STATS[s.key]?.percent ? '%' : ''}</span>
          </div>
        ))}
      </div>
      {filled.length > 0 && (
        <div className="small muted upgrades">
          {t('an.upgrades', { n: Math.min(used, UPGRADES) })}
          <span className="pips">{Array.from({ length: UPGRADES }, (_, i) => <i key={i} className={i < used ? 'on' : ''} />)}</span>
        </div>
      )}
    </div>
  );
}
