import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { useI18n } from '../I18nContext';
import { ELEMENTS, img, PATH_ICON, PATHS } from '../lib/gameData';
import type { Key } from '../lib/i18n';
import { getMyChars } from '../lib/myChars';
import { getRec } from '../lib/recommendations';
import { CharAvatar, SetBadge, useRoleLabel } from '../components/ui';

export default function CharactersPage() {
  const { data, rev, builds } = useData();
  const { t, lang } = useI18n();
  const roleLabel = useRoleLabel();
  const [q, setQ] = useState('');
  const [path, setPath] = useState('');
  const [element, setElement] = useState('');
  const [rarity, setRarity] = useState(0);
  const [onlyWithSets, setOnlyWithSets] = useState(false);
  const mine = useMemo(() => getMyChars(), [rev]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.characters ?? [])
      .map((c) => ({ c, ...getRec(c) }))
      .filter(({ c, rec }) =>
        (!term || c.name.toLowerCase().includes(term) || c.nameEn.toLowerCase().includes(term)) &&
        (!path || c.path === path) &&
        (!element || c.element === element) &&
        (!rarity || c.rarity === rarity) &&
        (!onlyWithSets || rec.relics.length > 0));
  }, [data, q, path, element, rarity, onlyWithSets, rev]);

  const date = new Date(builds.date).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US');

  return (
    <>
      <section className="hero">
        <h1>{t('list.title')}</h1>
        <p>{t('list.subtitle')}</p>
        <p className="small muted">{t('list.buildsFrom', { source: builds.source, date })}</p>
      </section>

      <div className="filters panel">
        <input className="grow" placeholder={t('list.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="icon-filter">
          {Object.keys(PATHS).map((p) => (
            <button key={p} className={path === p ? 'on' : ''} title={PATHS[p][lang]} onClick={() => setPath(path === p ? '' : p)}>
              <img src={img(`icon/path/${PATH_ICON[p]}Small.png`)} alt={PATHS[p][lang]} />
            </button>
          ))}
        </div>
        <div className="icon-filter">
          {Object.keys(ELEMENTS).map((e) => (
            <button key={e} className={element === e ? 'on' : ''} title={ELEMENTS[e].label[lang]} onClick={() => setElement(element === e ? '' : e)}>
              <img src={img(`icon/element/${e}.png`)} alt={ELEMENTS[e].label[lang]} />
            </button>
          ))}
        </div>
        <select value={rarity} onChange={(e) => setRarity(Number(e.target.value))}>
          <option value={0}>{t('list.allRarities')}</option>
          <option value={5}>5★</option>
          <option value={4}>4★</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={onlyWithSets} onChange={(e) => setOnlyWithSets(e.target.checked)} /> {t('list.onlyWithSets')}
        </label>
      </div>

      <div className="char-grid">
        {list.map(({ c, rec, source }) => (
          <Link key={c.id} to={`/personagem/${c.id}`} className="char-card">
            <CharAvatar c={c} size={72} />
            <div className="char-card-body">
              <div className="char-card-name">
                {c.name} {mine[c.id] && <span className="mine-dot" title={t('list.savedTip')}>●</span>}
              </div>
              <div className="muted small">{PATHS[c.path]?.[lang]} · {roleLabel(rec.role)}</div>
              <div className="mini-sets">
                {rec.relics[0]?.map((id) => <SetBadge key={id} id={id} />)}
                {rec.ornaments[0] && <SetBadge id={rec.ornaments[0]} />}
              </div>
              <span className={`src src-${source}`} title={t(`source.${source}.hint` as Key)}>{t(`source.${source}` as Key)}</span>
            </div>
          </Link>
        ))}
      </div>
      {!list.length && <p className="muted center">{t('list.empty')}</p>}
    </>
  );
}
