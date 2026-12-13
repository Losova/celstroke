import { Component, useState, useEffect } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import Preview from './pages/Preview.jsx';
import HomePage from './pages/HomePage.jsx';
import ViewerPage from './pages/ViewerPage.jsx';
import { fetchAppConfig } from './lib/api.js';
import AppShell from './components/AppShell.jsx';

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="setup">
        <h1>We couldn’t open this review.</h1>
        <p>Check your connection and the review link.</p>
        <button className="btn" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
const standalone = import.meta.env.VITE_PORTFOLIO === 'true';
export default function App() {
  const [config, setConfig] = useState(null),
    [error, setError] = useState('');
  const location = useLocation();
  useEffect(() => {
    if (standalone) return;
    fetchAppConfig()
      .then(setConfig)
      .catch(() =>
        setError(
          'Studio service unavailable. Check your connection and reload.'
        )
      );
  }, []);
  if (standalone)
    return (
      <Boundary>
        <Preview />
      </Boundary>
    );
  if (!config)
    return (
      <AppShell>
        <section className="setup" role="status">
          {error || 'Opening Celstroke…'}
          {error && (
            <button className="btn" onClick={() => window.location.reload()}>
              Retry
            </button>
          )}
        </section>
      </AppShell>
    );
  const preview = <Preview canUpload={config.uploadsEnabled} />;
  const start = config.uploadsEnabled ? <HomePage config={config} /> : preview;
  const viewer = <ViewerPage key={location.key} config={config} />;
  return (
    <Boundary key={location.key}>
      <Routes>
        <Route path="/" element={start} />
        <Route path="/new" element={start} />
        <Route path="/sample" element={preview} />
        <Route path="/v/:shareId" element={viewer} />
        <Route path="/o/:shareId/:ownerToken?" element={viewer} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Boundary>
  );
}
