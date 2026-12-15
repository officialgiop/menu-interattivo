import { HashRouter, Route, Routes } from 'react-router-dom';
import { AdminApp } from './admin/AdminApp';
import { ClientApp } from './client/ClientApp';
import { DemoPage } from './demo/DemoPage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ClientApp />} />
        <Route path="/admin" element={<AdminApp />} />
        <Route path="/demo" element={<DemoPage />} />
      </Routes>
    </HashRouter>
  );
}
