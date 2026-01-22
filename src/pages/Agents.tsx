import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { invoke } from "@tauri-apps/api/tauri";
import { Plus, Play, Square } from "lucide-react";
import { Agent } from "../types";

export default function Agents() {
  const navigate = useNavigate();
  const { data: agents = [], refetch } = useQuery<Agent[]>({
    queryKey: ["agents"],
    queryFn: async () => {
      return await invoke("list_agents");
    },
  });

  const handleStart = async (id: string) => {
    try {
      await invoke("start_agent", { agentId: id });
      refetch();
    } catch (error) {
      console.error("Failed to start agent:", error);
    }
  };

  const handleStop = async (id: string) => {
    try {
      await invoke("stop_agent", { agentId: id });
      refetch();
    } catch (error) {
      console.error("Failed to stop agent:", error);
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Agents
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage your AI agents
          </p>
        </div>
        <button
          onClick={() => navigate("/agents/new")}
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
            onClick={() => navigate("/agents/new")}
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
              onStart={handleStart}
              onStop={handleStop}
              onEdit={() => navigate(`/agents/${agent.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface AgentCardProps {
  agent: Agent;
  onStart: (id: string) => void;
  onStop: (id: string) => void;
  onEdit: () => void;
}

function AgentCard({ agent, onStart, onStop, onEdit }: AgentCardProps) {
  const isRunning = agent.status === "running";

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {agent.name}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {agent.description}
          </p>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      <div className="mb-4">
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Model</p>
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
          {agent.model.path.split("/").pop() || agent.model.path}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {isRunning ? (
          <button
            onClick={() => onStop(agent.id)}
            className="flex items-center gap-2 px-3 py-1.5 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/30 transition-colors"
          >
            <Square className="w-4 h-4" />
            Stop
          </button>
        ) : (
          <button
            onClick={() => onStart(agent.id)}
            className="flex items-center gap-2 px-3 py-1.5 bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-900/30 transition-colors"
          >
            <Play className="w-4 h-4" />
            Start
          </button>
        )}
        <button
          onClick={onEdit}
          className="flex-1 px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          Edit
        </button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Agent["status"] }) {
  const statusConfig = {
    stopped: { label: "Stopped", color: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" },
    starting: { label: "Starting", color: "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400" },
    running: { label: "Running", color: "bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400" },
    stopping: { label: "Stopping", color: "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400" },
    error: { label: "Error", color: "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400" },
  };

  const config = statusConfig[status] || statusConfig.stopped;

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded ${config.color}`}>
      {config.label}
    </span>
  );
}

