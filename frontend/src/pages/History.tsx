import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { HistoryEntry, OperationType } from '../types/firecrawl';

export function History() {
  const navigate = useNavigate();
  const { history, deleteHistoryItem, clearHistory, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | OperationType>('all');
  const [selected, setSelected] = useState<HistoryEntry | null>(null);

  const filtered = history.filter((item) => {
    const matchesType = typeFilter === 'all' || item.type === typeFilter;
    const matchesSearch =
      item.url.toLowerCase().includes(search.toLowerCase()) ||
      item.summary.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesSearch;
  });

  const handleClearAll = () => {
    if (window.confirm('Clear all local request history?')) {
      clearHistory();
      setSelected(null);
      showToast('info', 'History cleared');
    }
  };

  const handleRepeat = (item: HistoryEntry) => {
    if (item.type === 'scrape') navigate(`/scrape?url=${encodeURIComponent(item.url)}`);
    else if (item.type === 'crawl') navigate('/crawl');
    else if (item.type === 'map') navigate('/map');
    else navigate('/batch');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Locally stored requests (up to 50 recent entries).
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear All
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search URL or summary..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | OperationType)}
          className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-sm"
        >
          <option value="all">All Operations</option>
          <option value="scrape">Scrape</option>
          <option value="crawl">Crawl</option>
          <option value="map">Map</option>
          <option value="batch">Batch</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-10 text-center text-sm text-neutral-500">
          No matching history entries.
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-200 dark:divide-neutral-800">
          {filtered.map((item) => (
            <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                    {item.type}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      item.status === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="text-xs text-neutral-400">{item.durationMs}ms</span>
                  <span className="text-xs text-neutral-400">
                    {new Date(item.timestamp).toLocaleString()}
                  </span>
                </div>
                <div className="font-mono text-xs mt-1 truncate">{item.url}</div>
                <div className="text-xs text-neutral-500 mt-0.5 truncate">{item.summary}</div>
              </div>

              <div className="flex items-center gap-1.5">
                {item.responsePreview !== undefined && (
                  <button
                    type="button"
                    onClick={() => setSelected(selected?.id === item.id ? null : item)}
                    className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    title="View preview"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRepeat(item)}
                  className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  title="Repeat request"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteHistoryItem(item.id)}
                  className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-500"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="text-xs font-semibold mb-2">Response Preview ({selected.url})</div>
          <pre className="text-xs font-mono whitespace-pre-wrap break-words max-h-80 overflow-auto">
            {JSON.stringify(selected.responsePreview, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
