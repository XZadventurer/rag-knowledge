import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Knowledge from './pages/Knowledge/Knowledge';
import Detail from './pages/Knowledge/Detail';
import NotFound from './pages/NotFound/NotFound';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/knowledge" replace />} />
        <Route path="/knowledge" element={<Knowledge />} />
        <Route path="/knowledge/:fileId" element={<Detail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
