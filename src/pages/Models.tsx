import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/tauri';
import { open } from '@tauri-apps/api/dialog';
import {
  Cpu,
  HardDrive,
  Loader2,
  Plus,
  Power,
  PowerOff,
  Trash2,
  RefreshCw,
  FolderOpen,
  Zap,
  MemoryStick,
} from 'lucide-react';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

interface LoadedModel {
  id: string;
  path: string;
  config: {
    model_type: string | null;
    max_length: number | null;
    embedding_dimension: number | null;
    quantization: string | null;
  };
  loaded: boolean;
  model_type: string;
  parameter_count: number | null;
  context_length: number | null;
}

export default function Models() {
  const queryClient = useQueryClient();
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [loadPath, setLoadPath] = useState('');
  const [loadConfig, setLoadConfig] = useState({
    modelType: 'causal-lm',
    maxLength: 4096,
    embeddingDimension: 384,
    quantization: '',
  });

  const { data: models = [], isLoading } = useQuery<LoadedModel[]>({
    queryKey: ['models'],
    queryFn: async () => {
      try {
        return await invoke('list_models');
      } catch {
        return [];
      }
    },
    refetchInterval: 10_000,
  });

  const loadMutation = useMutation({
    mutationFn: async () => {
      return await invoke('load_model', {
        path: loadPath,
        config: {
          model_type: loadConfig.modelType || null,
          max_length: loadConfig.maxLength,
          embedding_dimension: loadConfig.embeddingDimension,
          quantization: loadConfig.quantization || null,
        },
      });
    },
    onSuccess: () => {
      toast('success', 'Model loaded', `Loaded from ${loadPath.split(/[\\/]/).pop()}`);
      setShowLoadDialog(false);
      setLoadPath('');
      queryClient.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (error) => {
      toast('error', 'Failed to load model', String(error));
    },
  });

  const unloadMutation = useMutation({
    mutationFn: async (handleId: string) => {
      return await invoke('unload_model', { handleId });
    },
    onSuccess: () => {
      toast('success', 'Model unloaded');
      queryClient.invalidateQueries({ queryKey: ['models'] });
    },
    onError: (error) => {
      toast('error', 'Failed to unload model', String(error));
    },
  });

  const handleSelectModelFile = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: 'Models',
            extensions: ['gguf', 'ggml', 'safetensors', 'bin', 'pt', 'pth'],
          },
        ],
      });
      if (selected && typeof selected === 'string') {
        setLoadPath(selected);
      }
    } catch (error) {
      toast('error', 'File selection failed', String(error));
    }
  };

  function formatParams(count: number | null): string {
    if (!count) return 'Unknown';
    if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(0)}M`;
    return `${count.toLocaleString()}`;
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Models</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage loaded models and inference engines
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => queryClient.invalidateQueries({ queryKey: ['models'] })}
            className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowLoadDialog(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Load Model
          </button>
        </div>
      </div>

      {/* Load Model Dialog */}
      {showLoadDialog && (
        <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 border border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Load Model
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Model File
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={loadPath}
                  onChange={(e) => setLoadPath(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                  placeholder="/path/to/model.gguf"
                />
                <button
                  onClick={handleSelectModelFile}
                  className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <FolderOpen className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Model Type
                </label>
                <select
                  value={loadConfig.modelType}
                  onChange={(e) =>
                    setLoadConfig((c) => ({ ...c, modelType: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                >
                  <option value="causal-lm">Causal LM (GPT/LLaMA)</option>
                  <option value="embedding">Embedding</option>
                  <option value="classifier">Classifier</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Quantization
                </label>
                <select
                  value={loadConfig.quantization}
                  onChange={(e) =>
                    setLoadConfig((c) => ({ ...c, quantization: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                >
                  <option value="">Auto-detect</option>
                  <option value="4bit">4-bit</option>
                  <option value="8bit">8-bit</option>
                  <option value="fp16">FP16</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Max Context Length
                </label>
                <input
                  type="number"
                  value={loadConfig.maxLength}
                  onChange={(e) =>
                    setLoadConfig((c) => ({ ...c, maxLength: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Embedding Dimension
                </label>
                <input
                  type="number"
                  value={loadConfig.embeddingDimension}
                  onChange={(e) =>
                    setLoadConfig((c) => ({
                      ...c,
                      embeddingDimension: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => loadMutation.mutate()}
                disabled={!loadPath.trim() || loadMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
              >
                {loadMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                Load
              </button>
              <button
                onClick={() => {
                  setShowLoadDialog(false);
                  setLoadPath('');
                }}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Models Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        </div>
      ) : models.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-12 text-center">
          <Cpu className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500 dark:text-gray-400 mb-2">No models loaded</p>
          <p className="text-gray-400 dark:text-gray-500 text-sm mb-4">
            Load a GGUF, SafeTensors, or PyTorch model to get started
          </p>
          <button
            onClick={() => setShowLoadDialog(true)}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Load Model
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {models.map((model) => (
            <div
              key={model.id}
              className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                    {model.path.split(/[\\/]/).pop()}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
                    {model.path}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 ml-2 px-2 py-1 text-xs font-medium rounded',
                    model.loaded
                      ? 'bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                  )}
                >
                  {model.loaded ? 'Loaded' : 'Unloaded'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <InfoPill
                  label="Type"
                  value={model.model_type || 'Unknown'}
                  icon={Cpu}
                />
                <InfoPill
                  label="Parameters"
                  value={formatParams(model.parameter_count)}
                  icon={MemoryStick}
                />
                <InfoPill
                  label="Context"
                  value={model.context_length ? `${model.context_length.toLocaleString()} tokens` : 'N/A'}
                  icon={HardDrive}
                />
                <InfoPill
                  label="Quantization"
                  value={model.config?.quantization || 'Auto'}
                  icon={Zap}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => unloadMutation.mutate(model.id)}
                  disabled={unloadMutation.isPending}
                  className="flex items-center gap-2 px-3 py-1.5 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded hover:bg-red-200 dark:hover:bg-red-900/30 transition-colors text-sm"
                >
                  <PowerOff className="w-4 h-4" />
                  Unload
                </button>
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  ID: {model.id.substring(0, 8)}...
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoPill({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon className="w-3.5 h-3.5 text-gray-400" />
      <div>
        <p className="text-xs text-gray-400 dark:text-gray-500">{label}</p>
        <p className="font-medium text-gray-700 dark:text-gray-300 text-xs">{value}</p>
      </div>
    </div>
  );
}
