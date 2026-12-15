import { HashRouter, Route, Routes } from 'react-router-dom';
import { AdminApp } from './admin/AdminApp';
import { ClientApp } from './client/ClientApp';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ClientApp />} />
        <Route path="/admin" element={<AdminApp />} />
        <Route path="/demo" element={<div>Demo</div>} />
      </Routes>
    </HashRouter>
  );
}
