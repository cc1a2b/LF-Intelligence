import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, useParams } from "react-router-dom";
import { invoke } from "@tauri-apps/api/tauri";
import { Save } from "lucide-react";
import { AgentDefinition } from "../types";

const agentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  systemPrompt: z.string().min(1, "System prompt is required"),
  temperature: z.number().min(0).max(2),
  maxTokens: z.number().min(1).max(100000),
  model: z.object({
    type: z.enum(["llm", "embedding", "classifier"]),
    path: z.string().min(1, "Model path is required"),
    quantization: z.enum(["4bit", "8bit", "fp16"]).optional(),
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
    type: z.enum(["none", "buffer", "summary", "vector"]),
    maxMessages: z.number().optional(),
    summaryModel: z.string().optional(),
  }),
  plugins: z.array(z.string()).default([]),
});

type AgentFormData = z.infer<typeof agentSchema>;

export default function AgentBuilder() {
  const navigate = useNavigate();
  const { id } = useParams();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AgentFormData>({
    resolver: zodResolver(agentSchema),
    defaultValues: {
      name: "",
      description: "",
      systemPrompt: "",
      temperature: 0.7,
      maxTokens: 2048,
      model: {
        type: "llm",
        path: "",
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
        type: "none",
      },
      plugins: [],
    },
  });

  const onSubmit = async (data: AgentFormData) => {
    try {
      const definition: AgentDefinition = {
        id: id,
        ...data,
      };

      await invoke("create_agent", {
        request: { definition },
      });

      navigate("/agents");
    } catch (error) {
      console.error("Failed to create agent:", error);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          {id ? "Edit Agent" : "Create Agent"}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Configure your AI agent settings
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Basic Information</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Name
              </label>
              <input
                {...register("name")}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="Customer Support Bot"
              />
              {errors.name && (
                <p className="text-red-500 text-sm mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </label>
              <input
                {...register("description")}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="A helpful customer support agent"
              />
              {errors.description && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.description.message}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Model Configuration</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Model Path
              </label>
              <input
                {...register("model.path")}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="/path/to/model.gguf"
              />
              {errors.model?.path && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.model.path.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Model Type
              </label>
              <select
                {...register("model.type")}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="llm">LLM</option>
                <option value="embedding">Embedding</option>
                <option value="classifier">Classifier</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">System Prompt</h2>

          <div>
            <textarea
              {...register("systemPrompt")}
              rows={8}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
              placeholder="You are a helpful assistant..."
            />
            {errors.systemPrompt && (
              <p className="text-red-500 text-sm mt-1">
                {errors.systemPrompt.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-5 h-5" />
            {isSubmitting ? "Saving..." : "Save Agent"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/agents")}
            className="px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

