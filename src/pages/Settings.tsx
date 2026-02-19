import { useState } from 'react';
import { invoke } from '@tauri-apps/api/tauri';
import { open } from '@tauri-apps/api/dialog';
import {
  Settings as SettingsIcon,
  Monitor,
  Sun,
  Moon,
  HardDrive,
  Shield,
  Cpu,
  Info,
  FolderOpen,
  Save,
  RotateCcw,
} from 'lucide-react';
import { useAppSettings, Theme } from '../stores/app';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

type SettingsSection = 'general' | 'models' | 'security' | 'storage' | 'about';

const sections: Array<{
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'general', label: 'General', icon: SettingsIcon },
  { id: 'models', label: 'Models & GPU', icon: Cpu },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'about', label: 'About', icon: Info },
];

export default function Settings() {
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Settings</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Configure your LF-Intelligence platform
        </p>
      </div>

      <div className="flex gap-8">
        {/* Section Nav */}
        <nav className="w-48 shrink-0 space-y-1">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  activeSection === section.id
                    ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                )}
              >
                <Icon className="w-4 h-4" />
                {section.label}
              </button>
            );
          })}
        </nav>

        {/* Section Content */}
        <div className="flex-1 max-w-2xl">
          {activeSection === 'general' && <GeneralSettings />}
          {activeSection === 'models' && <ModelSettings />}
          {activeSection === 'security' && <SecuritySettings />}
          {activeSection === 'storage' && <StorageSettings />}
          {activeSection === 'about' && <AboutSection />}
        </div>
      </div>
    </div>
  );
}

function GeneralSettings() {
  const { settings, updateSettings } = useAppSettings();

  const themeOptions: Array<{ value: Theme; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const handleSelectDataDir = async () => {
    try {
      const selected = await open({ directory: true });
      if (selected && typeof selected === 'string') {
        updateSettings({ dataDirectory: selected });
        toast('success', 'Data directory updated');
      }
    } catch (error) {
      toast('error', 'Failed to select directory', String(error));
    }
  };

  return (
    <SettingsCard title="General" description="Basic application settings">
      <div className="space-y-6">
        {/* Theme */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Theme
          </label>
          <div className="flex gap-2">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  onClick={() => updateSettings({ theme: opt.value })}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors',
                    settings.theme === opt.value
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Data Directory */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Data Directory
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={settings.dataDirectory}
              onChange={(e) => updateSettings({ dataDirectory: e.target.value })}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
              placeholder="/path/to/data"
            />
            <button
              onClick={handleSelectDataDir}
              className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              <FolderOpen className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Where agents, models, and collections are stored
          </p>
        </div>

        {/* Max Concurrent Agents */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Max Concurrent Agents: {settings.maxConcurrentAgents}
          </label>
          <input
            type="range"
            value={settings.maxConcurrentAgents}
            onChange={(e) => updateSettings({ maxConcurrentAgents: Number(e.target.value) })}
            min={1}
            max={16}
            className="w-full accent-primary-600"
          />
          <div className="flex justify-between text-xs text-gray-400">
            <span>1</span>
            <span>16</span>
          </div>
        </div>

        {/* Auto Save */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Auto-save Interval
          </label>
          <select
            value={settings.autoSaveInterval}
            onChange={(e) => updateSettings({ autoSaveInterval: Number(e.target.value) })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
          >
            <option value={10000}>10 seconds</option>
            <option value={30000}>30 seconds</option>
            <option value={60000}>1 minute</option>
            <option value={300000}>5 minutes</option>
            <option value={0}>Disabled</option>
          </select>
        </div>
      </div>
    </SettingsCard>
  );
}

function ModelSettings() {
  const { settings, updateSettings } = useAppSettings();

  const handleSelectModelDir = async () => {
    try {
      const selected = await open({ directory: true });
      if (selected && typeof selected === 'string') {
        updateSettings({ defaultModelPath: selected });
        toast('success', 'Model directory updated');
      }
    } catch (error) {
      toast('error', 'Failed to select directory', String(error));
    }
  };

  return (
    <SettingsCard title="Models & GPU" description="Configure model defaults and hardware acceleration">
      <div className="space-y-6">
        {/* Default Model Path */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Model Directory
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={settings.defaultModelPath}
              onChange={(e) => updateSettings({ defaultModelPath: e.target.value })}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
              placeholder="/path/to/models"
            />
            <button
              onClick={handleSelectModelDir}
              className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              <FolderOpen className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Default Quantization */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Default Quantization
          </label>
          <select
            value={settings.defaultQuantization}
            onChange={(e) =>
              updateSettings({
                defaultQuantization: e.target.value as '4bit' | '8bit' | 'fp16',
              })
            }
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
          >
            <option value="4bit">4-bit (GPTQ/GGML Q4) - Lowest memory</option>
            <option value="8bit">8-bit (GPTQ/GGML Q8) - Balanced</option>
            <option value="fp16">FP16 (Half precision) - Best quality</option>
          </select>
        </div>

        {/* GPU Toggle */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              GPU Acceleration
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Use CUDA/Metal when available
            </p>
          </div>
          <ToggleSwitch
            enabled={settings.gpuEnabled}
            onChange={(enabled) => updateSettings({ gpuEnabled: enabled })}
          />
        </div>
      </div>
    </SettingsCard>
  );
}

function SecuritySettings() {
  const { settings, updateSettings } = useAppSettings();

  return (
    <SettingsCard title="Security" description="Encryption, access control, and audit settings">
      <div className="space-y-6">
        {/* Encryption */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Data Encryption (AES-256-GCM)
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Encrypt stored data at rest
            </p>
          </div>
          <ToggleSwitch
            enabled={settings.encryptionEnabled}
            onChange={(enabled) => updateSettings({ encryptionEnabled: enabled })}
          />
        </div>

        {/* Audit Logging */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Audit Logging
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Log all agent operations for compliance
            </p>
          </div>
          <ToggleSwitch
            enabled={settings.auditLoggingEnabled}
            onChange={(enabled) => updateSettings({ auditLoggingEnabled: enabled })}
          />
        </div>

        {/* Security Info */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <p className="text-sm text-blue-800 dark:text-blue-200 font-medium mb-1">
            Privacy-First Architecture
          </p>
          <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
            <li>All data processed locally - never leaves your machine</li>
            <li>No external API calls for model inference</li>
            <li>Plugin sandbox prevents unauthorized access</li>
            <li>Per-agent access control for data sources</li>
          </ul>
        </div>
      </div>
    </SettingsCard>
  );
}

function StorageSettings() {
  const { settings, updateSettings } = useAppSettings();

  const handleSelectVectorDbPath = async () => {
    try {
      const selected = await open({ directory: true });
      if (selected && typeof selected === 'string') {
        updateSettings({ vectorDbPath: selected });
        toast('success', 'Vector DB path updated');
      }
    } catch (error) {
      toast('error', 'Failed to select directory', String(error));
    }
  };

  return (
    <SettingsCard title="Storage" description="Configure storage paths and cache settings">
      <div className="space-y-6">
        {/* Vector DB Path */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Vector Database Path
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={settings.vectorDbPath}
              onChange={(e) => updateSettings({ vectorDbPath: e.target.value })}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-sm"
              placeholder="/path/to/vector-db"
            />
            <button
              onClick={handleSelectVectorDbPath}
              className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              <FolderOpen className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Cache Size */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Max Cache Size: {settings.maxCacheSize} MB
          </label>
          <input
            type="range"
            value={settings.maxCacheSize}
            onChange={(e) => updateSettings({ maxCacheSize: Number(e.target.value) })}
            min={128}
            max={8192}
            step={128}
            className="w-full accent-primary-600"
          />
          <div className="flex justify-between text-xs text-gray-400">
            <span>128 MB</span>
            <span>8 GB</span>
          </div>
        </div>

        {/* Clear Cache Button */}
        <div>
          <button
            onClick={() => {
              localStorage.removeItem('lfip-chat-history');
              toast('success', 'Cache cleared');
            }}
            className="flex items-center gap-2 px-4 py-2 border border-red-300 dark:border-red-600 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            Clear Chat History Cache
          </button>
        </div>
      </div>
    </SettingsCard>
  );
}

function AboutSection() {
  return (
    <SettingsCard title="About" description="LF-Intelligence Platform information">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-500 dark:text-gray-400">Version</p>
            <p className="font-medium text-gray-900 dark:text-gray-100">0.1.0</p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400">License</p>
            <p className="font-medium text-gray-900 dark:text-gray-100">MIT / Apache-2.0</p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400">Runtime</p>
            <p className="font-medium text-gray-900 dark:text-gray-100">Tauri + React + Rust</p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400">ML Framework</p>
            <p className="font-medium text-gray-900 dark:text-gray-100">Candle (Rust)</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Core Capabilities
          </h4>
          <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
            <li>Local model inference (GGUF, SafeTensors, PyTorch)</li>
            <li>RAG pipeline with vector database</li>
            <li>Multi-agent orchestration with workflows</li>
            <li>Plugin system with sandbox execution</li>
            <li>AES-256-GCM encryption at rest</li>
            <li>Inter-agent communication bus</li>
          </ul>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Built with privacy-first architecture. All processing happens locally on your infrastructure.
          </p>
        </div>
      </div>
    </SettingsCard>
  );
}

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</p>
      </div>
      {children}
    </div>
  );
}

function ToggleSwitch({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
        enabled ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform',
          enabled ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );
}
