import React, { useEffect, useRef, useState } from 'react';
import { Download, Globe, Loader2, StopCircle, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cancelCrawl, extractErrorMessage, getCrawlStatus, isValidHttpUrl, startCrawl } from '../services/firecrawlApi';
import type { CrawlStatusResponse, ScrapeData, ScrapeFormat } from '../types/firecrawl';

export function Crawl() {
  const { settings, addHistory, showToast } = useApp();

  const [url, setUrl] = useState('https://example.com');
  const [limit, setLimit] = useState(settings.defaultCrawlLimit);
  const [includePaths, setIncludePaths] = useState('');
  const [excludePaths, setExcludePaths] = useState('');
  const [formats, setFormats] = useState<ScrapeFormat[]>(['markdown']);

  const [jobId, setJobId] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<CrawlStatusResponse | null>(null);
  const [selectedPage, setSelectedPage] = useState<ScrapeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pollRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const toggleFormat = (fmt: ScrapeFormat) => {
    setFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((f) => f !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHttpUrl(url)) {
      setError('Please enter a valid http:// or https:// URL.');
      return;
    }

    stopPolling();
    setLoading(true);
    setError(null);
    setStatusData(null);
    setSelectedPage(null);
    startTimeRef.current = performance.now();

    try {
      const res = await startCrawl(
        {
          url: url.trim(),
          limit,
          includePaths: includePaths.trim() ? includePaths.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
          excludePaths: excludePaths.trim() ? excludePaths.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
          scrapeOptions: { formats },
        },
        settings.apiUrl
      );

      if (!res.id) {
        throw new Error(res.error || 'No crawl job ID returned');
      }

      setJobId(res.id);
      showToast('info', `Crawl started (${res.id})`);

      pollRef.current = window.setInterval(async () => {
        try {
          const st = await getCrawlStatus(res.id!, settings.apiUrl);
          setStatusData(st);

          if (st.status === 'completed' || st.status === 'failed' || st.status === 'cancelled') {
            stopPolling();
            setLoading(false);
            const elapsed = Math.round(performance.now() - startTimeRef.current);
            addHistory({
              type: 'crawl',
              url: url.trim(),
              status: st.status === 'completed' ? 'success' : 'error',
              durationMs: elapsed,
              summary: `Crawl ${st.status} (${st.completed}/${st.total} pages)`,
              responsePreview: st.data?.slice(0, 3),
            });
            showToast(
              st.status === 'completed' ? 'success' : 'error',
              `Crawl ${st.status}: ${st.completed} pages`
            );
          }
        } catch (pollErr) {
          stopPolling();
          setLoading(false);
          setError(extractErrorMessage(pollErr));
        }
      }, 2000);
    } catch (err) {
      setLoading(false);
      const msg = extractErrorMessage(err);
      setError(msg);
      showToast('error', msg);
    }
  };

  const handleCancel = async () => {
    if (!jobId) return;
    stopPolling();
    try {
      await cancelCrawl(jobId, settings.apiUrl);
      setLoading(false);
      setStatusData((prev) => (prev ? { ...prev, status: 'cancelled' } : null));
      showToast('info', 'Crawl cancelled');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    }
  };

  const handleExportJson = () => {
    if (!statusData) return;
    const blob = new Blob([JSON.stringify(statusData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `crawl-${jobId || Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const progressPct =
    statusData && statusData.total > 0 ? Math.min(100, Math.round((statusData.completed / statusData.total) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Crawl</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Recursively crawl a website via <code className="font-mono text-orange-500">POST /v2/crawl</code>.
        </p>
      </div>

      <form
        onSubmit={handleStart}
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
          {loading ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-500 px-5 py-2 text-sm font-medium text-white hover:bg-red-600"
            >
              <StopCircle className="h-4 w-4" /> Cancel Crawl
            </button>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-2 text-sm font-medium text-white hover:bg-orange-600"
            >
              <Globe className="h-4 w-4" /> Start Crawl
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Max Pages</label>
            <input
              type="number"
              min={1}
              max={1000}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value) || 10)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Include Paths (comma-separated)</label>
            <input
              type="text"
              value={includePaths}
              onChange={(e) => setIncludePaths(e.target.value)}
              placeholder="/docs/*, /blog/*"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Exclude Paths (comma-separated)</label>
            <input
              type="text"
              value={excludePaths}
              onChange={(e) => setExcludePaths(e.target.value)}
              placeholder="/admin/*, /login"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-neutral-500">Formats:</span>
          {(['markdown', 'html', 'links'] as ScrapeFormat[]).map((fmt) => (
            <label
              key={fmt}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs cursor-pointer capitalize ${
                formats.includes(fmt)
                  ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                  : 'border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400'
              }`}
            >
              <input
                type="checkbox"
                checked={formats.includes(fmt)}
                onChange={() => toggleFormat(fmt)}
                className="sr-only"
              />
              {fmt}
            </label>
          ))}
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 flex items-center gap-2.5">
          <XCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {(jobId || statusData) && (
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs text-neutral-500">
                Job ID: <span className="font-mono text-neutral-800 dark:text-neutral-200">{jobId}</span>
              </div>
              <div className="flex items-center gap-2 text-sm font-medium">
                {loading && <Loader2 className="h-4 w-4 animate-spin text-orange-500" />}
                <span className="capitalize">{statusData?.status || 'starting'}</span>
                <span className="text-xs text-neutral-500">
                  ({statusData?.completed ?? 0} / {statusData?.total ?? 0} pages)
                </span>
              </div>
            </div>

            {statusData && (
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
            )}
          </div>

          <div className="w-full bg-neutral-200 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
            <div className="bg-orange-500 h-2 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>

          {statusData?.data && statusData.data.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 max-h-96 overflow-auto">
                {statusData.data.map((page, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedPage(page)}
                    className={`w-full text-left px-3 py-2.5 text-xs hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors ${
                      selectedPage === page ? 'bg-orange-50 dark:bg-orange-500/10' : ''
                    }`}
                  >
                    <div className="font-medium truncate">
                      {page.metadata?.title || page.metadata?.sourceURL || `Page ${idx + 1}`}
                    </div>
                    <div className="text-neutral-500 font-mono truncate mt-0.5">{page.metadata?.sourceURL}</div>
                  </button>
                ))}
              </div>

              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg p-3 max-h-96 overflow-auto bg-neutral-50 dark:bg-neutral-950">
                {selectedPage ? (
                  <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                    {selectedPage.markdown || selectedPage.html || JSON.stringify(selectedPage, null, 2)}
                  </pre>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-neutral-500 py-12">
                    Select a crawled page to view its content.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
