import { lazy, Suspense } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import TrainPage from './pages/TrainPage';
import TemplatesPage from './pages/TemplatesPage';
import ExercisesPage from './pages/ExercisesPage';
import HistoryPage from './pages/HistoryPage';
import SettingsPage from './pages/SettingsPage';

const StatsPage = lazy(() => import('./pages/StatsPage'));

const TABS = [
  { to: '/train', label: '训练' },
  { to: '/templates', label: '模板' },
  { to: '/exercises', label: '动作' },
  { to: '/history', label: '历史' },
  { to: '/stats', label: '统计' },
];

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/train" replace />} />
        <Route path="/train" element={<TrainPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/exercises" element={<ExercisesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/history/:id" element={<HistoryPage />} />
        <Route path="/stats" element={<Suspense fallback={null}><StatsPage /></Suspense>} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
      <nav className="navbar">
        <div className="navbar-inner">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to}>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
