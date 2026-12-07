import { useState } from 'react';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import { exportAll, importAll } from '../lib/myChars';
import { getSettings, remove, setSettings } from '../lib/storage';

export default function SettingsPage() {
  const { data, reload, bump, builds } = useData();
  const { t, lang, choice, setChoice } = useI18n();
  const [apiUrl, setApiUrl] = useState(getSettings().apiUrl);
  const [msg, setMsg] = useState<string | null>(null);
  const fmtDate = (d: string | number) => new Date(d).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US');

  const download = () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `honkairelics-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (f?: File) => {
    if (!f) return;
    try {
      importAll(await f.text());
      setApiUrl(getSettings().apiUrl);
      bump();
      setMsg(t('set.restored'));
    } catch (e) {
      setMsg((e as Error).message === 'badBackup' ? t('set.badBackup') : String(e));
    }
  };

  return (
    <>
      <section className="hero"><h1>{t('set.title')}</h1></section>
      <div className="two-col">
        <section className="panel">
          <h2>{t('set.language')}</h2>
          <select value={choice} onChange={(e) => setChoice(e.target.value as typeof choice)}>
            <option value="auto">{t('set.auto')}</option>
            <option value="pt">Português</option>
            <option value="en">English</option>
          </select>

          <h2 style={{ marginTop: 24 }}>{t('set.dataSource')}</h2>
          <label>{t('set.apiUrl')}
            <input placeholder="http://localhost:3000" value={apiUrl} onChange={(e) => setApiUrl(e.target.value.trim())} />
          </label>
          <p className="muted small">{t('set.apiInfo')}</p>
          <div className="row">
            <button onClick={() => { setSettings({ ...getSettings(), apiUrl }); reload(true); setMsg(t('set.savedMsg')); }}>{t('set.save')}</button>
            <button className="ghost" onClick={() => { remove('starRailScore'); reload(true); }}>{t('set.refresh')}</button>
          </div>
          {data && (
            <p className="muted small">
              {t('set.status', { chars: data.characters.length, sets: data.relicSets.length, date: fmtDate(data.fetchedAt) })}
              <br />
              {t('set.buildsStatus', {
                n: builds.count,
                source: `${builds.source}${builds.origin === 'api' ? ' (API)' : ''}${builds.hasScores ? ' + StarRailScore' : ''}`,
                date: fmtDate(builds.date),
              })}
            </p>
          )}
        </section>

        <section className="panel">
          <h2>{t('set.backup')}</h2>
          <p className="muted small">{t('set.backupInfo')}</p>
          <div className="row">
            <button onClick={download}>{t('set.export')}</button>
            <label className="link-btn file-btn">
              {t('set.import')}
              <input type="file" accept="application/json" onChange={(e) => upload(e.target.files?.[0])} hidden />
            </label>
          </div>
          <h2>{t('set.clear')}</h2>
          <button className="ghost danger" onClick={() => {
            if (!confirm(t('set.clearConfirm'))) return;
            ['myChars', 'customRecs', 'analyzerDraft'].forEach(remove);
            bump();
            setMsg(t('set.cleared'));
          }}>{t('set.clearBtn')}</button>
        </section>
      </div>
      {msg && <div className="panel notice">{msg}</div>}
    </>
  );
}
