import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/tauri';
import { open } from '@tauri-apps/api/dialog';
import {
  Upload,
  Database,
  Search,
  Trash2,
  Plus,
  FileText,
  File,
  FolderOpen,
  Loader2,
  X,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import { toast } from '../stores/notifications';
import { cn } from '../utils/cn';

interface VectorCollection {
  id: string;
  name: string;
  dimension: number;
  documentCount: number;
  createdAt?: string;
}

interface SearchResult {
  id: string;
  score: number;
  content: string;
  metadata: Record<string, unknown>;
}

interface IngestResult {
  documentId: string;
  chunksCreated: number;
}

export default function DataManagement() {
  const [activeTab, setActiveTab] = useState<'collections' | 'ingest' | 'search'>('collections');
  const queryClient = useQueryClient();

  const { data: collections = [], isLoading: collectionsLoading } = useQuery<VectorCollection[]>({
    queryKey: ['collections'],
    queryFn: async () => {
      try {
        return await invoke('list_collections');
      } catch {
        return [];
      }
    },
  });

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Data Management
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Manage your knowledge bases, ingest documents, and search collections
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 mb-6 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 w-fit">
        {[
          { id: 'collections' as const, label: 'Collections', icon: Database },
          { id: 'ingest' as const, label: 'Ingest Documents', icon: Upload },
          { id: 'search' as const, label: 'Search', icon: Search },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors',
                activeTab === tab.id
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'collections' && (
        <CollectionsTab
          collections={collections}
          isLoading={collectionsLoading}
          onRefresh={() => queryClient.invalidateQueries({ queryKey: ['collections'] })}
        />
      )}
      {activeTab === 'ingest' && (
        <IngestTab collections={collections} />
      )}
      {activeTab === 'search' && (
        <SearchTab collections={collections} />
      )}
    </div>
  );
}

function CollectionsTab({
  collections,
  isLoading,
  onRefresh,
}: {
  collections: VectorCollection[];
  isLoading: boolean;
  onRefresh: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDimension, setNewDimension] = useState(384);
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: async () => {
      return await invoke('create_collection', {
        name: newName,
        dimension: newDimension,
      });
    },
    onSuccess: () => {
      toast('success', 'Collection created', `"${newName}" created successfully`);
      setNewName('');
      setShowCreate(false);
      queryClient.invalidateQueries({ queryKey: ['collections'] });
    },
    onError: (error) => {
      toast('error', 'Failed to create collection', String(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (collectionId: string) => {
      return await invoke('delete_collection', { collectionId });
    },
    onSuccess: () => {
      toast('success', 'Collection deleted');
      queryClient.invalidateQueries({ queryKey: ['collections'] });
    },
    onError: (error) => {
      toast('error', 'Failed to delete collection', String(error));
    },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Vector Collections
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Collection
          </button>
        </div>
      </div>

      {/* Create Collection Modal */}
      {showCreate && (
        <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow p-6 border border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold mb-4">Create Collection</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Collection Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder="my-knowledge-base"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Embedding Dimension
              </label>
              <select
                value={newDimension}
                onChange={(e) => setNewDimension(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value={384}>384 (all-MiniLM-L6)</option>
                <option value={768}>768 (BERT base)</option>
                <option value={1024}>1024 (large models)</option>
                <option value={1536}>1536 (text-embedding-3-small)</option>
                <option value={3072}>3072 (text-embedding-3-large)</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => createMutation.mutate()}
                disabled={!newName.trim() || createMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
              >
                {createMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Create
              </button>
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collections Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        </div>
      ) : collections.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-12 text-center">
          <Database className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            No collections yet. Create a collection to start storing documents.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Create Collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((collection) => (
            <div
              key={collection.id}
              className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-primary-500" />
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                    {collection.name}
                  </h3>
                </div>
                <button
                  onClick={() => deleteMutation.mutate(collection.id)}
                  className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <div className="flex justify-between">
                  <span>Dimensions</span>
                  <span className="font-medium">{collection.dimension}</span>
                </div>
                <div className="flex justify-between">
                  <span>Documents</span>
                  <span className="font-medium">{collection.documentCount || 0}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function IngestTab({ collections }: { collections: VectorCollection[] }) {
  const [selectedCollection, setSelectedCollection] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [chunkSize, setChunkSize] = useState(512);
  const [chunkOverlap, setChunkOverlap] = useState(64);

  const ingestMutation = useMutation({
    mutationFn: async (filePath: string) => {
      const result: IngestResult = await invoke('ingest_file', {
        filePath,
        collectionId: selectedCollection,
        options: {
          chunk_size: chunkSize,
          chunk_overlap: chunkOverlap,
          chunking_strategy: 'semantic',
        },
      });
      return result;
    },
    onSuccess: (result) => {
      toast('success', 'File ingested', `Created ${result.chunksCreated} chunks`);
    },
    onError: (error) => {
      toast('error', 'Ingestion failed', String(error));
    },
  });

  const handleSelectFiles = async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [
          {
            name: 'Documents',
            extensions: ['pdf', 'txt', 'md', 'json', 'csv', 'html', 'xml', 'docx'],
          },
        ],
      });

      if (selected) {
        const files = Array.isArray(selected) ? selected : [selected];
        setSelectedFiles(files);
      }
    } catch (error) {
      toast('error', 'File selection failed', String(error));
    }
  };

  const handleIngest = async () => {
    if (!selectedCollection || selectedFiles.length === 0) return;

    for (const file of selectedFiles) {
      await ingestMutation.mutateAsync(file);
    }

    setSelectedFiles([]);
    toast('success', 'All files processed');
  };

  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">
        Ingest Documents
      </h2>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 space-y-6">
        {/* Collection Select */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Target Collection
          </label>
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          >
            <option value="">Select a collection...</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.dimension}d)
              </option>
            ))}
          </select>
        </div>

        {/* File Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Documents
          </label>
          <div
            onClick={handleSelectFiles}
            className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-8 text-center cursor-pointer hover:border-primary-400 dark:hover:border-primary-500 transition-colors"
          >
            <FolderOpen className="w-10 h-10 mx-auto text-gray-400 mb-3" />
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Click to select files
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Supported: PDF, TXT, Markdown, JSON, CSV, HTML, XML, DOCX
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="mt-3 space-y-2">
              {selectedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-gray-700 rounded-lg text-sm"
                >
                  <File className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="flex-1 truncate text-gray-700 dark:text-gray-300">
                    {file.split(/[\\/]/).pop()}
                  </span>
                  <button
                    onClick={() =>
                      setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chunking Options */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Chunk Size (tokens)
            </label>
            <input
              type="number"
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              min={100}
              max={4096}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Chunk Overlap (tokens)
            </label>
            <input
              type="number"
              value={chunkOverlap}
              onChange={(e) => setChunkOverlap(Number(e.target.value))}
              min={0}
              max={512}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
          </div>
        </div>

        {/* Ingest Button */}
        <button
          onClick={handleIngest}
          disabled={
            !selectedCollection ||
            selectedFiles.length === 0 ||
            ingestMutation.isPending
          }
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
        >
          {ingestMutation.isPending ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Ingest {selectedFiles.length} File{selectedFiles.length !== 1 ? 's' : ''}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function SearchTab({ collections }: { collections: VectorCollection[] }) {
  const [selectedCollection, setSelectedCollection] = useState('');
  const [query, setQuery] = useState('');
  const [topK, setTopK] = useState(5);
  const [results, setResults] = useState<SearchResult[]>([]);

  const searchMutation = useMutation({
    mutationFn: async () => {
      const res: SearchResult[] = await invoke('search_documents', {
        collectionId: selectedCollection,
        query,
        limit: topK,
      });
      return res;
    },
    onSuccess: (data) => {
      setResults(data);
      if (data.length === 0) {
        toast('info', 'No results found');
      }
    },
    onError: (error) => {
      toast('error', 'Search failed', String(error));
    },
  });

  return (
    <div className="max-w-3xl">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-6">
        Semantic Search
      </h2>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Collection
          </label>
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          >
            <option value="">Select a collection...</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Search Query
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim() && selectedCollection) {
                  searchMutation.mutate();
                }
              }}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              placeholder="Enter your search query..."
            />
            <button
              onClick={() => searchMutation.mutate()}
              disabled={!query.trim() || !selectedCollection || searchMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
            >
              {searchMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              Search
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Top K Results: {topK}
          </label>
          <input
            type="range"
            value={topK}
            onChange={(e) => setTopK(Number(e.target.value))}
            min={1}
            max={20}
            className="w-full accent-primary-600"
          />
        </div>
      </div>

      {/* Search Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Results ({results.length})
          </h3>
          {results.map((result, idx) => (
            <div
              key={result.id || idx}
              className="bg-white dark:bg-gray-800 rounded-lg shadow p-4"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-primary-600 dark:text-primary-400">
                  Match #{idx + 1}
                </span>
                <span className="text-xs bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400 px-2 py-0.5 rounded-full">
                  {(result.score * 100).toFixed(1)}% match
                </span>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                {result.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
