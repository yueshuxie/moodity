import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';

import AdminLayout from './components/Layout/AdminLayout';
import LoginPage from './pages/login';
import Dashboard from './pages/dashboard';
import Users from './pages/users';
import Musics from './pages/musics';
import MusicDetail from './pages/musics/detail';
import Reports from './pages/reports';
import GenerationJobs from './pages/jobs/generation';
import CopyrightJobs from './pages/jobs/copyright';
import Costs from './pages/costs';
import Rules from './pages/rules';
import AuditLogs from './pages/audit-logs';
import MoodScenes from './pages/mood-scenes';
import PresetOptions from './pages/preset-options';

import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={zhCN}>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<AdminLayout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="users" element={<Users />} />
              <Route path="musics" element={<Musics />} />
              <Route path="musics/:id" element={<MusicDetail />} />
              <Route path="reports" element={<Reports />} />
              <Route path="jobs/generation" element={<GenerationJobs />} />
              <Route path="jobs/copyright" element={<CopyrightJobs />} />
              <Route path="costs" element={<Costs />} />
              <Route path="preset-options" element={<PresetOptions />} />
              <Route path="mood-scenes" element={<MoodScenes />} />
              <Route path="rules" element={<Rules />} />
              <Route path="audit-logs" element={<AuditLogs />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </ConfigProvider>
    </QueryClientProvider>
  );
}

export default App;
