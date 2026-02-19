import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/tauri';
import { Plus, Play, Square, MessageSquare, Trash2, Edit3 } from 'lucide-react';
import { Agent } from '../types';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

export default function Agents() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: agents = [], refetch } = useQuery<Agent[]>({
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

  const startMutation = useMutation({
    mutationFn: async (id: string) => {
      await invoke('start_agent', { agentId: id });
    },
    onSuccess: () => {
      toast('success', 'Agent started');
      refetch();
    },
    onError: (error) => {
      toast('error', 'Failed to start agent', String(error));
    },
  });

  const stopMutation = useMutation({
    mutationFn: async (id: string) => {
      await invoke('stop_agent', { agentId: id });
    },
    onSuccess: () => {
      toast('success', 'Agent stopped');
      refetch();
    },
    onError: (error) => {
      toast('error', 'Failed to stop agent', String(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await invoke('delete_agent', { agentId: id });
    },
    onSuccess: () => {
      toast('success', 'Agent deleted');
      refetch();
    },
    onError: (error) => {
      toast('error', 'Failed to delete agent', String(error));
    },
  });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Agents</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage your AI agents ({agents.filter((a) => a.status === 'running').length} running)
          </p>
        </div>
        <button
          onClick={() => navigate('/agents/new')}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Create Agent
        </button>
      </div>

      {agents.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-12 text-center">
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            No agents yet. Create your first agent to get started.
          </p>
          <button
            onClick={() => navigate('/agents/new')}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Create Agent
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onStart={() => startMutation.mutate(agent.id)}
              onStop={() => stopMutation.mutate(agent.id)}
              onChat={() => navigate(`/agents/${agent.id}/chat`)}
              onEdit={() => navigate(`/agents/${agent.id}`)}
              onDelete={() => deleteMutation.mutate(agent.id)}
              isStarting={startMutation.isPending}
              isStopping={stopMutation.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface AgentCardProps {
  agent: Agent;
  onStart: () => void;
  onStop: () => void;
  onChat: () => void;
  onEdit: () => void;
  onDelete: () => void;
  isStarting: boolean;
  isStopping: boolean;
}

function AgentCard({
  agent,
  onStart,
  onStop,
  onChat,
  onEdit,
  onDelete,
  isStarting,
  isStopping,
}: AgentCardProps) {
  const isRunning = agent.status === 'running';

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
            {agent.name}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
            {agent.description}
          </p>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      <div className="mb-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-gray-400">Model</span>
          <span className="font-medium text-gray-700 dark:text-gray-300 truncate ml-2 max-w-[60%] text-right">
            {agent.model.path.split('/').pop() || agent.model.path}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-gray-400">Memory</span>
          <span className="font-medium text-gray-700 dark:text-gray-300 capitalize">
            {agent.memory.type}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-gray-400">Temperature</span>
          <span className="font-medium text-gray-700 dark:text-gray-300">
            {agent.temperature}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isRunning ? (
          <>
            <button
              onClick={onChat}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-100 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded hover:bg-primary-200 dark:hover:bg-primary-900/30 transition-colors text-sm font-medium"
            >
              <MessageSquare className="w-4 h-4" />
              Chat
            </button>
            <button
              onClick={onStop}
              disabled={isStopping}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/30 transition-colors text-sm"
            >
              <Square className="w-3.5 h-3.5" />
              Stop
            </button>
          </>
        ) : (
          <button
            onClick={onStart}
            disabled={isStarting}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-900/30 transition-colors text-sm"
          >
            <Play className="w-3.5 h-3.5" />
            Start
          </button>
        )}
        <button
          onClick={onEdit}
          className="p-1.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          <Edit3 className="w-4 h-4" />
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded hover:bg-red-100 dark:hover:bg-red-900/20 hover:text-red-500 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Agent['status'] }) {
  const statusConfig = {
    stopped: {
      label: 'Stopped',
      color: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
    },
    starting: {
      label: 'Starting',
      color: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400',
    },
    running: {
      label: 'Running',
      color: 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400',
    },
    stopping: {
      label: 'Stopping',
      color: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400',
    },
    error: {
      label: 'Error',
      color: 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400',
    },
  };

  const config = statusConfig[status] || statusConfig.stopped;

  return (
    <span className={cn('px-2 py-1 text-xs font-medium rounded shrink-0', config.color)}>
      {config.label}
    </span>
  );
}
