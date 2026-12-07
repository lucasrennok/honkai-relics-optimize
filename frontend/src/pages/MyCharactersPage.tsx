import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import { importByUid, UidError, type ImportResult } from '../lib/mihomo';
import { getMyChars, saveMyChar } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { subScore } from '../lib/scoring';
import { load, save } from '../lib/storage';
import { TARGETS } from '../lib/stats';
import { CharAvatar, GradeBadge } from '../components/ui';

export default function MyCharactersPage() {
  const { data, charById, rev, bump } = useData();
  const nav = useNavigate();
  const { t } = useI18n();
  const [uid, setUid] = useState(() => load('lastUid', ''));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<(ImportResult & { status: Record<string, 'new' | 'updated'> }) | null>(null);
  const [pick, setPick] = useState('');
  const mine = useMemo(() => Object.values(getMyChars()).sort((a, b) => b.updatedAt - a.updatedAt), [rev]);

  // Importa e já salva: quem estava salvo continua, quem veio na vitrine é adicionado ou atualizado.
  async function doImport() {
    setBusy(true); setMsg(null); setPreview(null);
    try {
      const res = await importByUid(uid.trim());
      save('lastUid', uid.trim());
      if (!res.characters.length) {
        setMsg(t('mine.emptyShowcase'));
        return;
      }
      const before = getMyChars();
      const status: Record<string, 'new' | 'updated'> = {};
      res.characters.forEach((c) => {
        status[c.charId] = before[c.charId] ? 'updated' : 'new';
        saveMyChar(c);
      });
      setPreview({ ...res, status });
      const added = Object.values(status).filter((x) => x === 'new').length;
      setMsg(t('mine.importSummary', {
        name: res.player.nickname,
        added,
        updated: res.characters.length - added,
        total: Object.keys(getMyChars()).length,
      }));
      bump();
    } catch (e) {
      setMsg(e instanceof UidError ? (e.code === 'invalid' ? t('uid.invalid') : t('uid.failed', { error: e.detail })) : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>{t('mine.title')}</h1>
        <p>{t('mine.subtitle')}</p>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>{t('mine.import')}</h2>
          <p className="muted small">{t('mine.importInfo')}</p>
          <p className="muted small">{t('mine.importAccumulates')}</p>
          <div className="row">
            <input placeholder="Ex.: 700000000" value={uid} onChange={(e) => setUid(e.target.value.replace(/\D/g, ''))} maxLength={10} />
            <button disabled={busy || uid.length < 9} onClick={doImport}>{busy ? t('mine.searching') : t('mine.search')}</button>
          </div>
          {preview && (
            <div className="import-preview">
              <p><b>{preview.player.nickname}</b> · {t('mine.trailblaze', { n: preview.player.level })}</p>
              <div className="chips">
                {preview.characters.map((c) => {
                  const ch = charById.get(c.charId);
                  const st = preview.status[c.charId];
                  return ch ? (
                    <Link key={c.charId} to={`/meus/${c.charId}`} className="chip">
                      <CharAvatar c={ch} size={36} /> {ch.name}
                      <span className={`badge-${st}`}>{st === 'new' ? t('mine.new') : t('mine.updated')}</span>
                    </Link>
                  ) : null;
                })}
              </div>
            </div>
          )}
          {msg && <p className="notice">{msg}</p>}
        </section>

        <section className="panel">
          <h2>{t('mine.manual')}</h2>
          <div className="row">
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">{t('common.chooseChar')}</option>
              {data?.characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button disabled={!pick} onClick={() => nav(`/meus/${pick}`)}>{t('mine.register')}</button>
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>{t('mine.saved', { n: mine.length })}</h2>
        {!mine.length && <p className="muted">{t('mine.none')}</p>}
        <div className="char-grid">
          {mine.map((m) => {
            const c = charById.get(m.charId);
            if (!c) return null;
            const { rec } = getRec(c);
            const relics = Object.values(m.relics);
            const avg = relics.length ? relics.reduce((a, r) => a + subScore(rec, r!).pct, 0) / relics.length : 0;
            const tgts = TARGETS.filter((t) => rec.targets[t.key] != null);
            const met = tgts.filter((t) => (m.stats[t.key] ?? -1) >= rec.targets[t.key]!).length;
            return (
              <div key={m.charId} className="char-card">
                <CharAvatar c={c} size={72} />
                <div className="char-card-body">
                  <div className="char-card-name">{c.name} {m.eidolon != null && <span className="muted small">E{m.eidolon}</span>}</div>
                  {m.lightCone && <div className="muted small">{m.lightCone}</div>}
                  <div className="small">{t('mine.relics')} {relics.length ? <><GradeBadge pct={avg} /> {avg.toFixed(0)}%</> : '—'}</div>
                  <div className="small">{t('mine.goalsMet')} <b>{met}/{tgts.length}</b></div>
                  <div className="row">
                    <Link to={`/personagem/${c.id}`} className="link-btn">{t('mine.viewBuild')}</Link>
                    <Link to={`/meus/${c.id}`} className="link-btn">{t('mine.edit')}</Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
