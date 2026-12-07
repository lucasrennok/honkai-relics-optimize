import { useState } from 'react';
import type { Recommendation } from '../lib/recommendations';
import { MAIN_STATS, statLabel, SUB_STATS, TARGETS, VARIABLE_SLOTS, SLOTS, type SlotKey } from '../lib/stats';
import { SetSelect } from './ui';

/** Editor da recomendação de um personagem (salvo no navegador). */
export default function RecEditor({ initial, onSave, onCancel }: {
  initial: Recommendation;
  onSave: (r: Recommendation) => void;
  onCancel: () => void;
}) {
  const [r, setR] = useState<Recommendation>(structuredClone(initial));
  const up = (patch: Partial<Recommendation>) => setR({ ...r, ...patch });

  const toggleMain = (slot: SlotKey, k: string) => {
    const cur = r.main[slot] ?? [];
    up({ main: { ...r.main, [slot]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } });
  };

  return (
    <div className="panel rec-editor">
      <h3>Editar recomendação</h3>
      <label>Função
        <input value={r.role} onChange={(e) => up({ role: e.target.value })} />
      </label>

      <h4>Sets de Caverna (opções em ordem de prioridade)</h4>
      {r.relics.map((opt, i) => (
        <div className="row" key={i}>
          <SetSelect planar={false} value={opt[0] ?? ''} onChange={(v) => up({ relics: r.relics.map((o, j) => (j === i ? [v, ...o.slice(1)] : o)) })} />
          <SetSelect planar={false} value={opt[1] ?? ''} onChange={(v) => up({ relics: r.relics.map((o, j) => (j === i ? (v ? [o[0], v] : [o[0]]) : o)) })} />
          <span className="muted small">{opt.length > 1 ? '2+2' : '4 peças'}</span>
          <button className="ghost" onClick={() => up({ relics: r.relics.filter((_, j) => j !== i) })}>remover</button>
        </div>
      ))}
      <button className="ghost" onClick={() => up({ relics: [...r.relics, ['']] })}>+ opção de set</button>

      <h4>Ornamentos Planares</h4>
      {r.ornaments.map((id, i) => (
        <div className="row" key={i}>
          <SetSelect planar value={id} onChange={(v) => up({ ornaments: r.ornaments.map((o, j) => (j === i ? v : o)) })} />
          <button className="ghost" onClick={() => up({ ornaments: r.ornaments.filter((_, j) => j !== i) })}>remover</button>
        </div>
      ))}
      <button className="ghost" onClick={() => up({ ornaments: [...r.ornaments, ''] })}>+ ornamento</button>

      <h4>Atributos principais aceitos</h4>
      {VARIABLE_SLOTS.map((slot) => (
        <div key={slot} className="main-toggle">
          <b>{SLOTS.find((s) => s.key === slot)!.label}:</b>
          {MAIN_STATS[slot].map((k) => (
            <label key={k} className="check">
              <input type="checkbox" checked={(r.main[slot] ?? []).includes(k)} onChange={() => toggleMain(slot, k)} /> {statLabel(k)}
            </label>
          ))}
        </div>
      ))}

      <h4>Peso dos substatus (0 = inútil, 1 = essencial)</h4>
      <div className="weights">
        {SUB_STATS.filter((k) => !['HPDelta', 'AttackDelta', 'DefenceDelta'].includes(k)).map((k) => (
          <label key={k}>
            <span>{statLabel(k)}</span>
            <input type="range" min={0} max={1} step={0.05} value={r.subs[k] ?? 0}
              onChange={(e) => up({ subs: { ...r.subs, [k]: Number(e.target.value) } })} />
            <span className="w">{(r.subs[k] ?? 0).toFixed(2)}</span>
          </label>
        ))}
      </div>

      <h4>Metas de end game</h4>
      <div className="targets-edit">
        {TARGETS.map((t) => (
          <label key={t.key}>{t.label}{t.percent ? ' (%)' : ''}
            <input type="number" value={r.targets[t.key] ?? ''} placeholder="—"
              onChange={(e) => up({ targets: { ...r.targets, [t.key]: e.target.value === '' ? undefined : Number(e.target.value) } })} />
          </label>
        ))}
      </div>

      <label>Observações
        <textarea rows={2} value={r.notes ?? ''} onChange={(e) => up({ notes: e.target.value })} />
      </label>

      <div className="row end">
        <button className="ghost" onClick={onCancel}>Cancelar</button>
        <button onClick={() => onSave({
          ...r,
          relics: r.relics.map((o) => o.filter(Boolean)).filter((o) => o.length),
          ornaments: r.ornaments.filter(Boolean),
        })}>Salvar no navegador</button>
      </div>
    </div>
  );
}
