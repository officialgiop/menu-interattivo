import { HashRouter, Route, Routes } from 'react-router-dom';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<div>Menu cliente</div>} />
        <Route path="/admin" element={<div>Pannello ristoratore</div>} />
        <Route path="/demo" element={<div>Demo</div>} />
      </Routes>
    </HashRouter>
  );
}
