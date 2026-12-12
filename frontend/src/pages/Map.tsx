import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Download, ExternalLink, Flame, Loader2, Map as MapIcon, Search, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractErrorMessage, isValidHttpUrl, mapWebsite } from '../services/firecrawlApi';

export function Map() {
  const navigate = useNavigate();
  const { settings, addHistory, showToast } = useApp();

  const [url, setUrl] = useState('https://example.com');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(100);
  const [filterText, setFilterText] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urls, setUrls] = useState<string[]>([]);

  const handleMap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHttpUrl(url)) {
      setError('Please enter a valid http:// or https:// URL.');
      return;
    }

    setLoading(true);
    setError(null);
    const start = performance.now();

    try {
      const res = await mapWebsite(
        {
          url: url.trim(),
          search: search.trim() || undefined,
          limit,
        },
        settings.apiUrl
      );
      const elapsed = Math.round(performance.now() - start);
      const normalized = (res.links || []).map((item) => (typeof item === 'string' ? item : item.url));
      setUrls(normalized);

      addHistory({
        type: 'map',
        url: url.trim(),
        status: 'success',
        durationMs: elapsed,
        summary: `Discovered ${normalized.length} URLs`,
        responsePreview: normalized.slice(0, 20),
      });
      showToast('success', `Discovered ${normalized.length} URLs in ${elapsed}ms`);
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      const msg = extractErrorMessage(err);
      setError(msg);
      addHistory({
        type: 'map',
        url: url.trim(),
        status: 'error',
        durationMs: elapsed,
        summary: msg,
      });
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const filteredUrls = urls.filter((u) => u.toLowerCase().includes(filterText.toLowerCase()));

  const copyText = async (text: string, msg: string) => {
    await navigator.clipboard.writeText(text);
    showToast('info', msg);
  };

  const downloadFile = (format: 'json' | 'csv') => {
    const content =
      format === 'json'
        ? JSON.stringify(filteredUrls, null, 2)
        : ['url', ...filteredUrls.map((u) => `"${u.replace(/"/g, '""')}"`)].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `map-urls-${Date.now()}.${format}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Map</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Discover URLs on a website via <code className="font-mono text-orange-500">POST /v2/map</code>.
        </p>
      </div>

      <form
        onSubmit={handleMap}
        className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            required
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapIcon className="h-4 w-4" />}
            {loading ? 'Discovering...' : 'Discover URLs'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Search Filter (optional)</label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. docs, pricing"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Limit</label>
            <input
              type="number"
              min={1}
              max={5000}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value) || 100)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 flex items-center gap-2.5">
          <XCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {urls.length > 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden">
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">{filteredUrls.length} URLs</span>
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-2 text-neutral-400" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter results..."
                  className="pl-8 pr-3 py-1 text-xs rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(filteredUrls.join('\n'), 'Copied all URLs')}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Copy className="h-3.5 w-3.5" /> Copy All
              </button>
              <button
                type="button"
                onClick={() => downloadFile('csv')}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() => downloadFile('json')}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" /> JSON
              </button>
            </div>
          </div>

          <div className="max-h-[500px] overflow-auto divide-y divide-neutral-200 dark:divide-neutral-800">
            {filteredUrls.map((u, idx) => (
              <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                <a
                  href={u}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-neutral-800 dark:text-neutral-200 hover:text-orange-500 truncate flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  <span className="truncate">{u}</span>
                </a>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(u, 'Copied URL')}
                    className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500"
                    title="Copy URL"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/scrape?url=${encodeURIComponent(u)}`)}
                    className="inline-flex items-center gap-1 rounded bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2 py-0.5 hover:bg-orange-100"
                    title="Send to Scrape"
                  >
                    <Flame className="h-3 w-3" /> Scrape
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
