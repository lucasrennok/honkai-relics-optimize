import { NavLink, Route, Routes } from 'react-router-dom';
import { useData } from './DataContext';
import CharactersPage from './pages/CharactersPage';
import CharacterDetailPage from './pages/CharacterDetailPage';
import RelicAnalyzerPage from './pages/RelicAnalyzerPage';
import MyCharactersPage from './pages/MyCharactersPage';
import MyCharacterEditPage from './pages/MyCharacterEditPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const { data, error, loading, reload } = useData();
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">✦</span> Honkai <b>Relics</b>
        </NavLink>
        <nav>
          <NavLink to="/" end>Personagens</NavLink>
          <NavLink to="/analisar">Analisar relíquia</NavLink>
          <NavLink to="/meus">Meus personagens</NavLink>
          <NavLink to="/config">Configurações</NavLink>
        </nav>
      </header>
      <main className="content">
        {loading && !data && <div className="panel center">Carregando dados do jogo…</div>}
        {error && !data && (
          <div className="panel error">
            <p>Não foi possível carregar os dados do jogo: {error}</p>
            <button onClick={() => reload(true)}>Tentar de novo</button>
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
        Dados do jogo: <a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noreferrer">StarRailRes</a> ·
        Importação por UID: <a href="https://march7th.xiaohei.moe/en/" target="_blank" rel="noreferrer">Mihomo API</a> ·
        Projeto de fã, sem afiliação com a HoYoverse. Seus dados ficam só no seu navegador.
      </footer>
    </div>
  );
}
