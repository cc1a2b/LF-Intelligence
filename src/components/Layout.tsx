import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  Bot,
  Settings,
  FileText,
  Workflow,
  Cpu,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAppSettings } from '../stores/app';
import { cn } from '../utils/cn';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { path: '/', label: 'Dashboard', icon: Home },
  { path: '/agents', label: 'Agents', icon: Bot },
  { path: '/workflows', label: 'Workflows', icon: Workflow },
  { path: '/data', label: 'Data', icon: FileText },
  { path: '/models', label: 'Models', icon: Cpu },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { settings, updateSettings } = useAppSettings();
  const collapsed = settings.sidebarCollapsed;

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar */}
      <aside
        className={cn(
          'bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col transition-all duration-200',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {/* Logo */}
        <div className={cn('border-b border-gray-200 dark:border-gray-700', collapsed ? 'p-3' : 'p-6')}>
          {collapsed ? (
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">LF</span>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                LF Intelligence
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Local-First AI Platform
              </p>
            </>
          )}
        </div>

        {/* Navigation */}
        <nav className={cn('flex-1 space-y-1', collapsed ? 'p-2' : 'px-4 py-3')}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg transition-colors',
                  collapsed ? 'p-3 justify-center' : 'px-4 py-2',
                  isActive
                    ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                )}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span className="font-medium">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Collapse Toggle */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-2">
          <button
            onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
            className="w-full flex items-center justify-center p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            {collapsed ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <ChevronLeft className="w-5 h-5" />
            )}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
