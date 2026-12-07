import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { DataProvider } from './DataContext';
import { I18nProvider } from './I18nContext';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* HashRouter: funciona no GitHub Pages sem configurar rotas no servidor */}
    <HashRouter>
      <I18nProvider>
        <DataProvider>
          <App />
        </DataProvider>
      </I18nProvider>
    </HashRouter>
  </React.StrictMode>,
);
