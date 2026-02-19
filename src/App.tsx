import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Dashboard from './pages/Dashboard';
import AgentBuilder from './pages/AgentBuilder';
import Agents from './pages/Agents';
import AgentChat from './pages/AgentChat';
import Workflows from './pages/Workflows';
import DataManagement from './pages/DataManagement';
import Models from './pages/Models';
import Settings from './pages/Settings';
import Layout from './components/Layout';
import ToastContainer from './components/ToastContainer';
import ErrorBoundary from './components/ErrorBoundary';
import { useAppSettings } from './stores/app';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 10_000,
      refetchOnWindowFocus: false,
    },
  },
});

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const getEffectiveTheme = useAppSettings((s) => s.getEffectiveTheme);
  const theme = useAppSettings((s) => s.settings.theme);

  useEffect(() => {
    const effective = getEffectiveTheme();
    document.documentElement.classList.toggle('dark', effective === 'dark');
  }, [theme, getEffectiveTheme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (useAppSettings.getState().settings.theme === 'system') {
        document.documentElement.classList.toggle('dark', mediaQuery.matches);
      }
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return <>{children}</>;
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <BrowserRouter>
            <Layout>
              <ErrorBoundary>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/agents" element={<Agents />} />
                  <Route path="/agents/new" element={<AgentBuilder />} />
                  <Route path="/agents/:id" element={<AgentBuilder />} />
                  <Route path="/agents/:id/chat" element={<AgentChat />} />
                  <Route path="/workflows" element={<Workflows />} />
                  <Route path="/data" element={<DataManagement />} />
                  <Route path="/models" element={<Models />} />
                  <Route path="/settings" element={<Settings />} />
                </Routes>
              </ErrorBoundary>
            </Layout>
          </BrowserRouter>
          <ToastContainer />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
