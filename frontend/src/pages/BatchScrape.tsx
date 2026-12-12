import React, { useEffect, useRef, useState } from 'react';
import { Download, Layers, Loader2, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractErrorMessage, getBatchScrapeStatus, isValidHttpUrl, startBatchScrape } from '../services/firecrawlApi';
import type { BatchScrapeStatusResponse, ScrapeFormat } from '../types/firecrawl';

export function BatchScrape() {
  const { settings, addHistory, showToast } = useApp();

  const [rawUrls, setRawUrls] = useState('https://example.com\nhttps://example.org');
  const [formats, setFormats] = useState<ScrapeFormat[]>(['markdown']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<BatchScrapeStatusResponse | null>(null);

  const pollRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => () => stopPolling(), []);

  const toggleFormat = (fmt: ScrapeFormat) => {
    setFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((f) => f !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = rawUrls
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const uniqueUrls = Array.from(new Set(lines));

    if (uniqueUrls.length === 0) {
      setError('Enter at least one URL.');
      return;
    }

    const invalid = uniqueUrls.filter((u) => !isValidHttpUrl(u));
    if (invalid.length > 0) {
      setError(`Invalid URL(s): ${invalid.slice(0, 3).join(', ')}`);
      return;
    }

    stopPolling();
    setLoading(true);
    setError(null);
    setStatusData(null);
    startTimeRef.current = performance.now();

    try {
      const res = await startBatchScrape({ urls: uniqueUrls, formats }, settings.apiUrl);
      if (!res.id) throw new Error(res.error || 'No batch job ID returned');
      setJobId(res.id);
      showToast('info', `Batch scrape started (${uniqueUrls.length} URLs)`);

      pollRef.current = window.setInterval(async () => {
        try {
          const st = await getBatchScrapeStatus(res.id!, settings.apiUrl);
          setStatusData(st);
          if (st.status === 'completed' || st.status === 'failed' || st.status === 'cancelled') {
            stopPolling();
            setLoading(false);
            const elapsed = Math.round(performance.now() - startTimeRef.current);
            addHistory({
              type: 'batch',
              url: `${uniqueUrls.length} URLs`,
              status: st.status === 'completed' ? 'success' : 'error',
              durationMs: elapsed,
              summary: `Batch ${st.status} (${st.completed}/${st.total})`,
              responsePreview: st.data?.slice(0, 3),
            });
            showToast(st.status === 'completed' ? 'success' : 'error', `Batch ${st.status}`);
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

  const handleExport = () => {
    if (!statusData) return;
    const blob = new Blob([JSON.stringify(statusData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `batch-scrape-${jobId || Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Batch Scrape</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Scrape multiple URLs in one job via <code className="font-mono text-orange-500">POST /v2/batch/scrape</code>.
        </p>
      </div>

      <form
        onSubmit={handleStart}
        className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 space-y-4"
      >
        <div>
          <label className="block text-xs font-medium text-neutral-500 mb-1.5">
            URLs (one per line — duplicates are automatically removed)
          </label>
          <textarea
            rows={5}
            value={rawUrls}
            onChange={(e) => setRawUrls(e.target.value)}
            className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-sm font-mono focus:border-orange-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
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

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            {loading ? 'Running Batch...' : 'Start Batch Scrape'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 flex items-center gap-2.5">
          <XCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {statusData && (
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium capitalize">
              Status: {statusData.status} ({statusData.completed} / {statusData.total})
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </button>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-auto">
            {(statusData.data || []).map((item, idx) => (
              <div key={idx} className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
                <div className="text-xs font-mono text-orange-500 mb-1">
                  {item.metadata?.sourceURL || `Item ${idx + 1}`}
                </div>
                <pre className="text-xs font-mono whitespace-pre-wrap break-words max-h-40 overflow-auto text-neutral-700 dark:text-neutral-300">
                  {item.markdown || item.html || JSON.stringify(item, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
