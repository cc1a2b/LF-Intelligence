import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/tauri';
import { open } from '@tauri-apps/api/dialog';
import { Save, FolderOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { AgentDefinition } from '../types';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

const agentSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().min(1, 'Description is required'),
  systemPrompt: z.string().min(1, 'System prompt is required'),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().min(1).max(100000),
  model: z.object({
    type: z.enum(['llm', 'embedding', 'classifier']),
    path: z.string().min(1, 'Model path is required'),
    quantization: z.enum(['4bit', '8bit', 'fp16']).optional(),
    parameters: z.object({
      temperature: z.number(),
      topP: z.number(),
      topK: z.number(),
      repeatPenalty: z.number(),
      maxTokens: z.number(),
      contextLength: z.number(),
    }),
  }),
  dataSources: z.array(z.any()).default([]),
  tools: z.array(z.any()).default([]),
  memory: z.object({
    type: z.enum(['none', 'buffer', 'summary', 'vector']),
    maxMessages: z.number().optional(),
    summaryModel: z.string().optional(),
  }),
  plugins: z.array(z.string()).default([]),
});

type AgentFormData = z.infer<typeof agentSchema>;

export default function AgentBuilder() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['basic', 'model', 'prompt'])
  );

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AgentFormData>({
    resolver: zodResolver(agentSchema),
    defaultValues: {
      name: '',
      description: '',
      systemPrompt: 'You are a helpful AI assistant. Answer questions accurately and concisely based on the provided context.',
      temperature: 0.7,
      maxTokens: 2048,
      model: {
        type: 'llm',
        path: '',
        quantization: undefined,
        parameters: {
          temperature: 0.7,
          topP: 0.9,
          topK: 40,
          repeatPenalty: 1.1,
          maxTokens: 2048,
          contextLength: 4096,
        },
      },
      dataSources: [],
      tools: [],
      memory: {
        type: 'buffer',
        maxMessages: 20,
      },
      plugins: [],
    },
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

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
        setValue('model.path', selected);
      }
    } catch (error) {
      toast('error', 'File selection failed', String(error));
    }
  };

  const onSubmit = async (data: AgentFormData) => {
    try {
      // Sync top-level temperature with model params
      data.model.parameters.temperature = data.temperature;
      data.model.parameters.maxTokens = data.maxTokens;

      const definition: AgentDefinition = {
        id: id,
        ...data,
      };

      await invoke('create_agent', {
        request: { definition },
      });

      toast('success', 'Agent saved', `"${data.name}" created successfully`);
      navigate('/agents');
    } catch (error) {
      toast('error', 'Failed to save agent', String(error));
    }
  };

  const watchMemoryType = watch('memory.type');

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          {id ? 'Edit Agent' : 'Create Agent'}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Configure your AI agent's model, behavior, and capabilities
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Basic Information */}
        <CollapsibleSection
          title="Basic Information"
          id="basic"
          expanded={expandedSections.has('basic')}
          onToggle={() => toggleSection('basic')}
        >
          <div className="space-y-4">
            <Field label="Agent Name" error={errors.name?.message}>
              <input
                {...register('name')}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="Customer Support Bot"
              />
            </Field>

            <Field label="Description" error={errors.description?.message}>
              <textarea
                {...register('description')}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="A helpful customer support agent that answers product questions"
              />
            </Field>
          </div>
        </CollapsibleSection>

        {/* Model Configuration */}
        <CollapsibleSection
          title="Model Configuration"
          id="model"
          expanded={expandedSections.has('model')}
          onToggle={() => toggleSection('model')}
        >
          <div className="space-y-4">
            <Field label="Model File" error={errors.model?.path?.message}>
              <div className="flex gap-2">
                <input
                  {...register('model.path')}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
                  placeholder="/path/to/model.gguf"
                />
                <button
                  type="button"
                  onClick={handleSelectModelFile}
                  className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <FolderOpen className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Model Type">
                <select
                  {...register('model.type')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                >
                  <option value="llm">LLM (Text Generation)</option>
                  <option value="embedding">Embedding Model</option>
                  <option value="classifier">Classifier</option>
                </select>
              </Field>

              <Field label="Quantization">
                <select
                  {...register('model.quantization')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                >
                  <option value="">Auto-detect</option>
                  <option value="4bit">4-bit (Lowest memory)</option>
                  <option value="8bit">8-bit (Balanced)</option>
                  <option value="fp16">FP16 (Best quality)</option>
                </select>
              </Field>
            </div>

            <Field label={`Context Length: ${watch('model.parameters.contextLength')}`}>
              <input
                type="range"
                {...register('model.parameters.contextLength', { valueAsNumber: true })}
                min={512}
                max={32768}
                step={512}
                className="w-full accent-primary-600"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>512</span>
                <span>32,768</span>
              </div>
            </Field>
          </div>
        </CollapsibleSection>

        {/* System Prompt */}
        <CollapsibleSection
          title="System Prompt"
          id="prompt"
          expanded={expandedSections.has('prompt')}
          onToggle={() => toggleSection('prompt')}
        >
          <Field error={errors.systemPrompt?.message}>
            <textarea
              {...register('systemPrompt')}
              rows={8}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
              placeholder="You are a helpful assistant..."
            />
          </Field>
          <div className="mt-2 flex gap-2">
            {[
              { label: 'General Assistant', prompt: 'You are a helpful AI assistant. Answer questions accurately and concisely. When you are unsure, say so.' },
              { label: 'RAG Q&A', prompt: 'You are a knowledgeable assistant. Answer questions based ONLY on the provided context. If the answer is not in the context, say "I don\'t have enough information to answer that." Always cite your sources.' },
              { label: 'Code Helper', prompt: 'You are an expert programmer. Help users write, debug, and understand code. Provide clear explanations and working code examples. Follow best practices and security guidelines.' },
            ].map((template) => (
              <button
                key={template.label}
                type="button"
                onClick={() => setValue('systemPrompt', template.prompt)}
                className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                {template.label}
              </button>
            ))}
          </div>
        </CollapsibleSection>

        {/* Generation Parameters */}
        <CollapsibleSection
          title="Generation Parameters"
          id="params"
          expanded={expandedSections.has('params')}
          onToggle={() => toggleSection('params')}
        >
          <div className="space-y-4">
            <Field label={`Temperature: ${watch('temperature')}`}>
              <input
                type="range"
                {...register('temperature', { valueAsNumber: true })}
                min={0}
                max={2}
                step={0.1}
                className="w-full accent-primary-600"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>Precise (0)</span>
                <span>Creative (2)</span>
              </div>
            </Field>

            <Field label={`Top P: ${watch('model.parameters.topP')}`}>
              <input
                type="range"
                {...register('model.parameters.topP', { valueAsNumber: true })}
                min={0}
                max={1}
                step={0.05}
                className="w-full accent-primary-600"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>0</span>
                <span>1.0</span>
              </div>
            </Field>

            <Field label={`Top K: ${watch('model.parameters.topK')}`}>
              <input
                type="range"
                {...register('model.parameters.topK', { valueAsNumber: true })}
                min={1}
                max={100}
                step={1}
                className="w-full accent-primary-600"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>1</span>
                <span>100</span>
              </div>
            </Field>

            <Field label={`Repeat Penalty: ${watch('model.parameters.repeatPenalty')}`}>
              <input
                type="range"
                {...register('model.parameters.repeatPenalty', { valueAsNumber: true })}
                min={1}
                max={2}
                step={0.05}
                className="w-full accent-primary-600"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>None (1.0)</span>
                <span>Heavy (2.0)</span>
              </div>
            </Field>

            <Field label="Max Tokens">
              <input
                type="number"
                {...register('maxTokens', { valueAsNumber: true })}
                min={1}
                max={100000}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </Field>
          </div>
        </CollapsibleSection>

        {/* Memory Configuration */}
        <CollapsibleSection
          title="Memory"
          id="memory"
          expanded={expandedSections.has('memory')}
          onToggle={() => toggleSection('memory')}
        >
          <div className="space-y-4">
            <Field label="Memory Type">
              <select
                {...register('memory.type')}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="none">None - No conversation history</option>
                <option value="buffer">Buffer - Keep last N messages</option>
                <option value="summary">Summary - Summarize older messages</option>
                <option value="vector">Vector - Semantic memory search</option>
              </select>
            </Field>

            {watchMemoryType === 'buffer' && (
              <Field label="Max Messages in Buffer">
                <input
                  type="number"
                  {...register('memory.maxMessages', { valueAsNumber: true })}
                  min={1}
                  max={100}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </Field>
            )}

            {watchMemoryType === 'summary' && (
              <Field label="Summary Model (optional)">
                <input
                  {...register('memory.summaryModel')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="Path to summary model (uses main model if empty)"
                />
              </Field>
            )}

            <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">
              {watchMemoryType === 'none' && 'Each query is independent. No conversation context is maintained.'}
              {watchMemoryType === 'buffer' && 'Keeps the most recent messages as context. Good for short conversations.'}
              {watchMemoryType === 'summary' && 'Older messages are summarized to save context window space. Good for long conversations.'}
              {watchMemoryType === 'vector' && 'Past messages are stored in vector DB and retrieved by semantic similarity. Best for knowledge-heavy agents.'}
            </div>
          </div>
        </CollapsibleSection>

        {/* Actions */}
        <div className="flex items-center gap-4 pt-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-5 h-5" />
            {isSubmitting ? 'Saving...' : 'Save Agent'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/agents')}
            className="px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function CollapsibleSection({
  title,
  id,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  id: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
      >
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>
      {expanded && (
        <div className="px-6 pb-6 animate-fade-in">{children}</div>
      )}
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
        </label>
      )}
      {children}
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
}
