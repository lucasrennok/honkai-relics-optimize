import { NavLink, Route, Routes } from 'react-router-dom';
import { useData } from './DataContext';
import { useI18n } from './I18nContext';
import CharactersPage from './pages/CharactersPage';
import CharacterDetailPage from './pages/CharacterDetailPage';
import RelicAnalyzerPage from './pages/RelicAnalyzerPage';
import MyCharactersPage from './pages/MyCharactersPage';
import MyCharacterEditPage from './pages/MyCharacterEditPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const { data, error, loading, reload, builds } = useData();
  const { t, lang, setChoice } = useI18n();
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">✦</span> Honkai <b>Relics</b>
        </NavLink>
        <nav>
          <NavLink to="/" end>{t('nav.characters')}</NavLink>
          <NavLink to="/analisar">{t('nav.analyzer')}</NavLink>
          <NavLink to="/meus">{t('nav.mine')}</NavLink>
          <NavLink to="/config">{t('nav.settings')}</NavLink>
        </nav>
        <div className="lang-switch" role="group" aria-label="Idioma / Language">
          <button className={lang === 'pt' ? 'on' : ''} onClick={() => setChoice('pt')} title="Português">PT</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setChoice('en')} title="English">EN</button>
        </div>
      </header>
      <main className="content">
        {loading && !data && <div className="panel center">{t('app.loading')}</div>}
        {error && !data && (
          <div className="panel error">
            <p>{t('app.loadError', { error })}</p>
            <button onClick={() => reload(true)}>{t('app.retry')}</button>
          </div>
        )}
        {data && (
          <Routes>
            <Route path="/" element={<CharactersPage />} />
            <Route path="/personagem/:id" element={<CharacterDetailPage />} />
            <Route path="/analisar" element={<RelicAnalyzerPage />} />
            <Route path="/meus" element={<MyCharactersPage />} />
            <Route path="/meus/:id" element={<MyCharacterEditPage />} />
            <Route path="/config" element={<SettingsPage />} />
          </Routes>
        )}
      </main>
      <footer className="footer">
        {t('footer.data')}: <a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noreferrer">StarRailRes</a> ·{' '}
        {t('footer.builds')}: <a href={builds.url} target="_blank" rel="noreferrer">{builds.source}</a> +{' '}
        <a href="https://github.com/Mar-7th/StarRailScore" target="_blank" rel="noreferrer">StarRailScore</a> ·{' '}
        {t('footer.usage')}: <a href="https://github.com/LvlUrArti/MocStats" target="_blank" rel="noreferrer">MocStats (LvlUrArti)</a> ·{' '}
        {t('footer.uid')}: <a href="https://march7th.xiaohei.moe/en/" target="_blank" rel="noreferrer">Mihomo API</a> ·{' '}
        {t('footer.disclaimer')}
      </footer>
    </div>
  );
}
