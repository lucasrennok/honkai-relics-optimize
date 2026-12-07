import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { ELEMENTS, img, PATH_ICON, PATHS } from '../lib/gameData';
import { getMyChars } from '../lib/myChars';
import { getRec, SOURCE_LABEL } from '../lib/recommendations';
import { CharAvatar, SetBadge } from '../components/ui';

export default function CharactersPage() {
  const { data, rev } = useData();
  const [q, setQ] = useState('');
  const [path, setPath] = useState('');
  const [element, setElement] = useState('');
  const [rarity, setRarity] = useState(0);
  const [onlyCurated, setOnlyCurated] = useState(false);
  const mine = useMemo(() => getMyChars(), [rev]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.characters ?? [])
      .map((c) => ({ c, ...getRec(c) }))
      .filter(({ c, source }) =>
        (!term || c.name.toLowerCase().includes(term) || c.nameEn.toLowerCase().includes(term)) &&
        (!path || c.path === path) &&
        (!element || c.element === element) &&
        (!rarity || c.rarity === rarity) &&
        (!onlyCurated || source !== 'generic'));
  }, [data, q, path, element, rarity, onlyCurated, rev]);

  return (
    <>
      <section className="hero">
        <h1>Builds e relíquias para cada personagem</h1>
        <p>Escolha um personagem para ver sets recomendados, atributos principais, prioridade de substatus e metas de end game.</p>
      </section>

      <div className="filters panel">
        <input placeholder="Buscar personagem…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="icon-filter">
          {Object.keys(PATHS).map((p) => (
            <button key={p} className={path === p ? 'on' : ''} title={PATHS[p]} onClick={() => setPath(path === p ? '' : p)}>
              <img src={img(`icon/path/${PATH_ICON[p]}Small.png`)} alt={PATHS[p]} />
            </button>
          ))}
        </div>
        <div className="icon-filter">
          {Object.keys(ELEMENTS).map((e) => (
            <button key={e} className={element === e ? 'on' : ''} title={ELEMENTS[e].label} onClick={() => setElement(element === e ? '' : e)}>
              <img src={img(`icon/element/${e}.png`)} alt={ELEMENTS[e].label} />
            </button>
          ))}
        </div>
        <select value={rarity} onChange={(e) => setRarity(Number(e.target.value))}>
          <option value={0}>Todas raridades</option>
          <option value={5}>5★</option>
          <option value={4}>4★</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={onlyCurated} onChange={(e) => setOnlyCurated(e.target.checked)} /> Só com build curada
        </label>
      </div>

      <div className="char-grid">
        {list.map(({ c, rec, source }) => (
          <Link key={c.id} to={`/personagem/${c.id}`} className="char-card">
            <CharAvatar c={c} size={72} />
            <div className="char-card-body">
              <div className="char-card-name">
                {c.name} {mine[c.id] && <span className="mine-dot" title="Salvo em Meus personagens">●</span>}
              </div>
              <div className="muted small">{PATHS[c.path]} · {rec.role}</div>
              <div className="mini-sets">
                {rec.relics[0]?.map((id) => <SetBadge key={id} id={id} />)}
                {rec.ornaments[0] && <SetBadge id={rec.ornaments[0]} />}
              </div>
              <span className={`src src-${source}`}>{SOURCE_LABEL[source]}</span>
            </div>
          </Link>
        ))}
      </div>
      {!list.length && <p className="muted center">Nenhum personagem encontrado.</p>}
    </>
  );
}
