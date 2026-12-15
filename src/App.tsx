import { HashRouter, Route, Routes } from 'react-router-dom';
import { AdminApp } from './admin/AdminApp';
import { ClientApp } from './client/ClientApp';
import { DemoPage } from './demo/DemoPage';
import { ErrorBoundary } from './ErrorBoundary';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<ErrorBoundary><ClientApp /></ErrorBoundary>} />
        <Route path="/admin" element={<ErrorBoundary><AdminApp /></ErrorBoundary>} />
        <Route path="/demo" element={<ErrorBoundary><DemoPage /></ErrorBoundary>} />
      </Routes>
    </HashRouter>
  );
}
