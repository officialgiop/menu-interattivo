import { HashRouter, Route, Routes } from 'react-router-dom';
import { ClientApp } from './client/ClientApp';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ClientApp />} />
        <Route path="/admin" element={<div>Pannello ristoratore</div>} />
        <Route path="/demo" element={<div>Demo</div>} />
      </Routes>
    </HashRouter>
  );
}
