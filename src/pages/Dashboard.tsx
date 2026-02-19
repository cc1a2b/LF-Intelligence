import { useQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/tauri';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Activity,
  Database,
  Cpu,
  Plus,
  ArrowRight,
  MessageSquare,
  TrendingUp,
  Clock,
  FileText,
  Zap,
} from 'lucide-react';
import { Agent } from '../types';
import { useChatStore } from '../stores/chat';
import { cn } from '../utils/cn';

export default function Dashboard() {
  const navigate = useNavigate();

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ['agents'],
    queryFn: async () => {
      try {
        return await invoke('list_agents');
      } catch {
        return [];
      }
    },
    refetchInterval: 5_000,
  });

  const { conversations } = useChatStore();

  const runningAgents = agents.filter((a) => a.status === 'running').length;
  const totalAgents = agents.length;
  const totalConversations = Object.values(conversations).flat().length;
  const totalMessages = Object.values(conversations)
    .flat()
    .reduce((sum, conv) => sum + conv.messages.length, 0);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Overview of your AI agents and system status
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Total Agents"
          value={totalAgents}
          subtitle={`${runningAgents} running`}
          icon={Bot}
          color="blue"
          onClick={() => navigate('/agents')}
        />
        <StatCard
          title="Running Agents"
          value={runningAgents}
          subtitle={runningAgents > 0 ? 'Active' : 'None active'}
          icon={Activity}
          color="green"
          onClick={() => navigate('/agents')}
        />
        <StatCard
          title="Conversations"
          value={totalConversations}
          subtitle={`${totalMessages} messages`}
          icon={MessageSquare}
          color="purple"
        />
        <StatCard
          title="System Status"
          value="Online"
          subtitle="All systems operational"
          icon={Cpu}
          color="orange"
        />
      </div>

      {/* Quick Actions + Agent Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Quick Actions */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Quick Actions
          </h2>
          <div className="space-y-3">
            <QuickAction
              icon={Plus}
              label="Create Agent"
              description="Build a new AI agent"
              onClick={() => navigate('/agents/new')}
            />
            <QuickAction
              icon={FileText}
              label="Ingest Documents"
              description="Add to knowledge base"
              onClick={() => navigate('/data')}
            />
            <QuickAction
              icon={Zap}
              label="Load Model"
              description="Load a local model"
              onClick={() => navigate('/models')}
            />
          </div>
        </div>

        {/* Active Agents */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Agent Status
            </h2>
            <button
              onClick={() => navigate('/agents')}
              className="text-sm text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {agents.length === 0 ? (
            <div className="text-center py-8">
              <Bot className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                No agents configured yet
              </p>
              <button
                onClick={() => navigate('/agents/new')}
                className="mt-3 text-sm text-primary-600 dark:text-primary-400 hover:underline"
              >
                Create your first agent
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {agents.slice(0, 5).map((agent) => (
                <AgentStatusRow
                  key={agent.id}
                  agent={agent}
                  onChat={() => navigate(`/agents/${agent.id}/chat`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Recent Activity
        </h2>
        <RecentActivity />
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  color: 'blue' | 'green' | 'purple' | 'orange';
  onClick?: () => void;
}

function StatCard({ title, value, subtitle, icon: Icon, color, onClick }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400',
  };

  return (
    <div
      className={cn(
        'bg-white dark:bg-gray-800 rounded-lg shadow p-6 transition-shadow',
        onClick && 'cursor-pointer hover:shadow-lg'
      )}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-2">{value}</p>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>
          )}
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  description,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
    >
      <div className="p-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
        <Icon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
      </div>
      <div>
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{label}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{description}</p>
      </div>
    </button>
  );
}

function AgentStatusRow({
  agent,
  onChat,
}: {
  agent: Agent;
  onChat: () => void;
}) {
  const isRunning = agent.status === 'running';

  const statusColors = {
    stopped: 'bg-gray-400',
    starting: 'bg-yellow-400 animate-pulse',
    running: 'bg-green-400',
    stopping: 'bg-yellow-400 animate-pulse',
    error: 'bg-red-400',
  };

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
      <div className={cn('w-2.5 h-2.5 rounded-full shrink-0', statusColors[agent.status] || statusColors.stopped)} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {agent.name}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {agent.model.path.split('/').pop()}
        </p>
      </div>
      <span className="text-xs text-gray-400 dark:text-gray-500 capitalize shrink-0">
        {agent.status}
      </span>
      {isRunning && (
        <button
          onClick={onChat}
          className="shrink-0 p-1.5 rounded hover:bg-primary-100 dark:hover:bg-primary-900/20 text-primary-600 dark:text-primary-400 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function RecentActivity() {
  const { conversations } = useChatStore();

  const allConversations = Object.values(conversations)
    .flat()
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 5);

  if (allConversations.length === 0) {
    return (
      <div className="text-center py-8">
        <Clock className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          No recent activity. Start chatting with an agent to see activity here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {allConversations.map((conv) => (
        <div
          key={conv.id}
          className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
        >
          <MessageSquare className="w-4 h-4 text-gray-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-gray-900 dark:text-gray-100 truncate">
              {conv.title}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {conv.messages.length} messages
            </p>
          </div>
          <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">
            {new Date(conv.updatedAt).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
}
