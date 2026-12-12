import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { extractErrorMessage, isValidHttpUrl, scrapeUrl } from '../services/firecrawlApi';
import type { ScrapeFormat, ScrapeResponse } from '../types/firecrawl';

const FORMAT_OPTIONS: { id: ScrapeFormat; label: string }[] = [
  { id: 'markdown', label: 'Markdown' },
  { id: 'html', label: 'HTML' },
  { id: 'rawHtml', label: 'Raw HTML' },
  { id: 'links', label: 'Links' },
  { id: 'screenshot', label: 'Screenshot' },
];

type ResultTab = 'markdown' | 'html' | 'json' | 'links' | 'metadata' | 'screenshot';

export function Scrape() {
  const [searchParams] = useSearchParams();
  const { settings, addHistory, showToast } = useApp();

  const [url, setUrl] = useState(searchParams.get('url') || 'https://example.com');
  const [formats, setFormats] = useState<ScrapeFormat[]>([settings.defaultFormat]);
  const [onlyMainContent, setOnlyMainContent] = useState(true);
  const [timeoutMs, setTimeoutMs] = useState(settings.defaultTimeout);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [loading, setLoading] = useState(false);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScrapeResponse | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('markdown');
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const paramUrl = searchParams.get('url');
    if (paramUrl) setUrl(paramUrl);
  }, [searchParams]);

  const toggleFormat = (fmt: ScrapeFormat) => {
    setFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((f) => f !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleScrape = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isValidHttpUrl(url)) {
      setError('Please enter a valid http:// or https:// URL.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setDurationMs(null);
    const start = performance.now();

    try {
      const res = await scrapeUrl(
        {
          url: url.trim(),
          formats,
          onlyMainContent,
          timeout: timeoutMs,
        },
        settings.apiUrl,
        controller.signal
      );
      const elapsed = Math.round(performance.now() - start);
      setDurationMs(elapsed);
      setResult(res);

      if (res.data?.markdown) setActiveTab('markdown');
      else if (res.data?.html || res.data?.rawHtml) setActiveTab('html');
      else if (res.data?.links) setActiveTab('links');
      else setActiveTab('json');

      addHistory({
        type: 'scrape',
        url: url.trim(),
        status: 'success',
        durationMs: elapsed,
        summary: `Scraped (${formats.join(', ')})`,
        responsePreview: res,
      });
      showToast('success', `Scraped in ${elapsed}ms`);
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      const msg = extractErrorMessage(err);
      setDurationMs(elapsed);
      setError(msg);
      addHistory({
        type: 'scrape',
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

  const getActiveContent = (): string => {
    if (!result?.data) return '';
    switch (activeTab) {
      case 'markdown':
        return result.data.markdown || '';
      case 'html':
        return result.data.html || result.data.rawHtml || '';
      case 'links':
        return (result.data.links || []).join('\n');
      case 'metadata':
        return JSON.stringify(result.data.metadata || {}, null, 2);
      case 'json':
        return JSON.stringify(result, null, 2);
      case 'screenshot':
        return result.data.screenshot || '';
    }
  };

  const handleCopy = async () => {
    const text = getActiveContent();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    showToast('info', 'Copied to clipboard');
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const text = getActiveContent();
    if (!text) return;
    const ext = activeTab === 'markdown' ? 'md' : activeTab === 'html' ? 'html' : 'json';
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `scrape-${Date.now()}.${ext}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setResult(null);
    setError(null);
    setDurationMs(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Scrape</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Extract content from a single webpage via <code className="font-mono text-orange-500">POST /v2/scrape</code>.
        </p>
      </div>

      <form
        onSubmit={handleScrape}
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
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
            {loading ? 'Scraping...' : 'Scrape'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-neutral-500">Formats:</span>
            {FORMAT_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs cursor-pointer select-none transition-colors ${
                  formats.includes(opt.id)
                    ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                    : 'border-neutral-200 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formats.includes(opt.id)}
                  onChange={() => toggleFormat(opt.id)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMainContent}
              onChange={(e) => setOnlyMainContent(e.target.checked)}
              className="rounded border-neutral-300 text-orange-500 focus:ring-orange-500"
            />
            Main content only
          </label>

          <button
            type="button"
            onClick={() => setShowAdvanced((s) => !s)}
            className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 ml-auto"
          >
            Advanced
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showAdvanced && (
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Timeout (ms)</label>
              <input
                type="number"
                min={1000}
                max={120000}
                step={1000}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(Number(e.target.value) || 30000)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
              />
            </div>
          </div>
        )}
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <XCircle className="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
            <div>
              <div className="font-medium">Scrape failed</div>
              <div className="text-xs mt-0.5 opacity-90">{error}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleScrape()}
            className="inline-flex items-center gap-1 rounded-md border border-red-300 dark:border-red-800 px-2.5 py-1 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900/50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-1">
              {(['markdown', 'html', 'json', 'links', 'metadata', 'screenshot'] as ResultTab[]).map((tab) => {
                if (tab === 'screenshot' && !result.data?.screenshot) return null;
                if (tab === 'links' && !result.data?.links) return null;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                      activeTab === tab
                        ? 'bg-orange-500 text-white'
                        : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {tab === 'html' ? 'HTML Source' : tab}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {durationMs !== null && (
                <span className="text-xs text-neutral-500 mr-1">{durationMs}ms</span>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="p-4 max-h-[600px] overflow-auto">
            {activeTab === 'markdown' && (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {result.data?.markdown || '*No markdown content returned.*'}
                </ReactMarkdown>
              </div>
            )}

            {activeTab === 'html' && (
              <pre className="text-xs font-mono whitespace-pre-wrap break-words text-neutral-800 dark:text-neutral-200">
                {result.data?.html || result.data?.rawHtml || 'No HTML content returned.'}
              </pre>
            )}

            {activeTab === 'json' && (
              <pre className="text-xs font-mono whitespace-pre-wrap break-words text-neutral-800 dark:text-neutral-200">
                {JSON.stringify(result, null, 2)}
              </pre>
            )}

            {activeTab === 'links' && (
              <ul className="space-y-1.5 text-xs">
                {(result.data?.links || []).map((link, idx) => (
                  <li key={idx} className="flex items-center gap-2 font-mono">
                    <ExternalLink className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-orange-600 dark:text-orange-400 hover:underline break-all"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {activeTab === 'metadata' && (
              <pre className="text-xs font-mono whitespace-pre-wrap break-words text-neutral-800 dark:text-neutral-200">
                {JSON.stringify(result.data?.metadata || {}, null, 2)}
              </pre>
            )}

            {activeTab === 'screenshot' && result.data?.screenshot && (
              <img
                src={result.data.screenshot}
                alt="Page screenshot"
                className="max-w-full rounded-lg border border-neutral-200 dark:border-neutral-800"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
