import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/tauri';
import {
  Workflow,
  Plus,
  Play,
  Trash2,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronRight,
  GitBranch,
  Zap,
} from 'lucide-react';
import { Agent } from '../types';
import { WorkflowEngine } from '../core/workflow/engine';
import {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowExecution,
  ExecutionStatus,
} from '../core/workflow/types';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

interface SavedWorkflow {
  id: string;
  definition: WorkflowDefinition;
  lastRun?: WorkflowExecution;
  createdAt: number;
  updatedAt: number;
}

export default function Workflows() {
  const [workflows, setWorkflows] = useState<SavedWorkflow[]>([]);
  const [runningWorkflows, setRunningWorkflows] = useState<Set<string>>(new Set());

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ['agents'],
    queryFn: async () => {
      try {
        return await invoke('list_agents');
      } catch {
        return [];
      }
    },
  });

  const handleRunWorkflow = async (workflow: SavedWorkflow) => {
    try {
      setRunningWorkflows((prev) => new Set(prev).add(workflow.id));

      const engine = new WorkflowEngine();
      const execution = await engine.execute(workflow.definition, {});

      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === workflow.id
            ? { ...w, lastRun: execution, updatedAt: Date.now() }
            : w
        )
      );

      if (execution.status === 'completed') {
        toast('success', 'Workflow completed', `"${workflow.definition.name}" finished successfully`);
      } else {
        toast('error', 'Workflow failed', execution.error || 'Unknown error');
      }
    } catch (error) {
      toast('error', 'Workflow execution failed', String(error));
    } finally {
      setRunningWorkflows((prev) => {
        const next = new Set(prev);
        next.delete(workflow.id);
        return next;
      });
    }
  };

  const handleDeleteWorkflow = (id: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
    toast('success', 'Workflow deleted');
  };

  const handleCreateWorkflow = () => {
    const newWorkflow: SavedWorkflow = {
      id: `wf_${Date.now()}`,
      definition: {
        id: `wf_${Date.now()}`,
        name: 'New Workflow',
        description: 'A new workflow',
        entrypoint: {
          type: 'sequential',
          id: 'root',
          nodes: [],
        },
        variables: {},
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setWorkflows((prev) => [...prev, newWorkflow]);
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Workflows</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Orchestrate multi-agent workflows and automations
          </p>
        </div>
        <button
          onClick={handleCreateWorkflow}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          New Workflow
        </button>
      </div>

      {/* Workflow Templates */}
      {workflows.length === 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Templates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <TemplateCard
              title="Document Processing"
              description="Ingest document, extract text, generate summary, store in vector DB"
              icon={GitBranch}
              steps={['Extract text', 'Chunk document', 'Generate embeddings', 'Store in collection']}
              onUse={() => {
                const wf = createDocumentProcessingWorkflow();
                setWorkflows([wf]);
                toast('success', 'Workflow created from template');
              }}
            />
            <TemplateCard
              title="Q&A Pipeline"
              description="Receive question, search knowledge base, generate answer with citations"
              icon={Zap}
              steps={['Embed query', 'Search vector DB', 'Build context', 'Generate response']}
              onUse={() => {
                const wf = createQAPipelineWorkflow();
                setWorkflows([wf]);
                toast('success', 'Workflow created from template');
              }}
            />
            <TemplateCard
              title="Multi-Agent Analysis"
              description="Route input to specialized agents in parallel, then aggregate results"
              icon={Workflow}
              steps={['Split input', 'Agent A analysis', 'Agent B analysis', 'Merge results']}
              onUse={() => {
                const wf = createMultiAgentWorkflow();
                setWorkflows([wf]);
                toast('success', 'Workflow created from template');
              }}
            />
          </div>
        </div>
      )}

      {/* Workflow List */}
      {workflows.length > 0 && (
        <div className="space-y-4">
          {workflows.map((wf) => (
            <WorkflowCard
              key={wf.id}
              workflow={wf}
              isRunning={runningWorkflows.has(wf.id)}
              onRun={() => handleRunWorkflow(wf)}
              onDelete={() => handleDeleteWorkflow(wf.id)}
            />
          ))}
        </div>
      )}

      {workflows.length === 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-12 text-center">
          <Workflow className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400 mb-2">No workflows yet</p>
          <p className="text-gray-400 dark:text-gray-500 text-sm mb-4">
            Create a workflow to orchestrate multiple agents or use a template above
          </p>
          <button
            onClick={handleCreateWorkflow}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Create Workflow
          </button>
        </div>
      )}
    </div>
  );
}

function WorkflowCard({
  workflow,
  isRunning,
  onRun,
  onDelete,
}: {
  workflow: SavedWorkflow;
  isRunning: boolean;
  onRun: () => void;
  onDelete: () => void;
}) {
  const statusIcon = (status?: ExecutionStatus) => {
    if (isRunning) return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    if (!status) return <Clock className="w-4 h-4 text-gray-400" />;
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const nodeCount = countNodes(workflow.definition.entrypoint);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          {statusIcon(workflow.lastRun?.status)}
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">
              {workflow.definition.name}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {workflow.definition.description}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onRun}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded hover:bg-green-200 dark:hover:bg-green-900/30 transition-colors text-sm"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
        <span>{nodeCount} nodes</span>
        <span>Type: {workflow.definition.entrypoint.type}</span>
        {workflow.lastRun && (
          <span>
            Last run: {new Date(workflow.lastRun.startTime).toLocaleString()} ({workflow.lastRun.status})
          </span>
        )}
      </div>
    </div>
  );
}

function TemplateCard({
  title,
  description,
  icon: Icon,
  steps,
  onUse,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  steps: string[];
  onUse: () => void;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
      <Icon className="w-8 h-8 text-primary-500 mb-3" />
      <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">{description}</p>
      <div className="space-y-1 mb-4">
        {steps.map((step, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
            <ChevronRight className="w-3 h-3 text-primary-400" />
            {step}
          </div>
        ))}
      </div>
      <button
        onClick={onUse}
        className="w-full py-2 text-sm bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded hover:bg-primary-100 dark:hover:bg-primary-900/30 transition-colors"
      >
        Use Template
      </button>
    </div>
  );
}

function countNodes(node: WorkflowNode): number {
  let count = 1;
  if ('nodes' in node && Array.isArray((node as any).nodes)) {
    for (const child of (node as any).nodes) {
      count += countNodes(child);
    }
  }
  if ('thenNode' in node && (node as any).thenNode) {
    count += countNodes((node as any).thenNode);
  }
  if ('elseNode' in node && (node as any).elseNode) {
    count += countNodes((node as any).elseNode);
  }
  if ('body' in node && (node as any).body) {
    count += countNodes((node as any).body);
  }
  return count;
}

function createDocumentProcessingWorkflow(): SavedWorkflow {
  return {
    id: `wf_${Date.now()}`,
    definition: {
      id: `wf_${Date.now()}`,
      name: 'Document Processing Pipeline',
      description: 'Ingest, chunk, embed, and store documents in the vector database',
      entrypoint: {
        type: 'sequential',
        id: 'root',
        nodes: [
          {
            type: 'tool',
            id: 'extract',
            toolId: 'data-processor:extract-text',
            parameters: { path: '${inputFile}' },
            outputVariable: 'extractedText',
          },
          {
            type: 'tool',
            id: 'chunk',
            toolId: 'data-processor:chunk-text',
            parameters: { text: '${extractedText}', chunkSize: 512 },
            outputVariable: 'chunks',
          },
          {
            type: 'agent',
            id: 'embed',
            agentId: 'embedding-agent',
            input: '${chunks}',
            outputVariable: 'embeddings',
          },
          {
            type: 'tool',
            id: 'store',
            toolId: 'vector-db:insert',
            parameters: { collection: '${collection}', vectors: '${embeddings}' },
            outputVariable: 'result',
          },
        ],
      },
      variables: {
        inputFile: '',
        collection: 'default',
      },
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

function createQAPipelineWorkflow(): SavedWorkflow {
  return {
    id: `wf_${Date.now()}`,
    definition: {
      id: `wf_${Date.now()}`,
      name: 'Q&A Pipeline',
      description: 'Search knowledge base and generate an answer with citations',
      entrypoint: {
        type: 'sequential',
        id: 'root',
        nodes: [
          {
            type: 'agent',
            id: 'embed-query',
            agentId: 'embedding-agent',
            input: '${question}',
            outputVariable: 'queryEmbedding',
          },
          {
            type: 'tool',
            id: 'search',
            toolId: 'vector-db:search',
            parameters: {
              collection: '${collection}',
              query: '${queryEmbedding}',
              topK: 5,
            },
            outputVariable: 'searchResults',
          },
          {
            type: 'agent',
            id: 'answer',
            agentId: 'qa-agent',
            input: 'Context: ${searchResults}\n\nQuestion: ${question}',
            outputVariable: 'answer',
          },
        ],
      },
      variables: {
        question: '',
        collection: 'default',
      },
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

function createMultiAgentWorkflow(): SavedWorkflow {
  return {
    id: `wf_${Date.now()}`,
    definition: {
      id: `wf_${Date.now()}`,
      name: 'Multi-Agent Analysis',
      description: 'Run multiple agents in parallel and merge their outputs',
      entrypoint: {
        type: 'sequential',
        id: 'root',
        nodes: [
          {
            type: 'parallel',
            id: 'parallel-analysis',
            nodes: [
              {
                type: 'agent',
                id: 'sentiment',
                agentId: 'sentiment-agent',
                input: '${input}',
                outputVariable: 'sentimentResult',
              },
              {
                type: 'agent',
                id: 'summary',
                agentId: 'summarizer-agent',
                input: '${input}',
                outputVariable: 'summaryResult',
              },
              {
                type: 'agent',
                id: 'entities',
                agentId: 'ner-agent',
                input: '${input}',
                outputVariable: 'entitiesResult',
              },
            ],
            outputVariable: 'parallelResults',
          },
          {
            type: 'transform',
            id: 'merge',
            expression: '{ sentiment: sentimentResult, summary: summaryResult, entities: entitiesResult }',
            outputVariable: 'finalResult',
          },
        ],
      },
      variables: {
        input: '',
      },
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
