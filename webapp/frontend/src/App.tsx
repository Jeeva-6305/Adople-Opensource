import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  Globe,
  History,
  LayoutDashboard,
  Loader2,
  Moon,
  Play,
  PlusCircle,
  Search,
  Settings as SettingsIcon,
  Square,
  Sun,
  Table as TableIcon,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, JobDetail, JobSummary, StudioSettings } from './services/api';

type PageKey = 'dashboard' | 'scrape' | 'crawler' | 'results' | 'export' | 'history' | 'settings';

const NAV_ITEMS: { key: PageKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'scrape', label: 'New Scrape', icon: PlusCircle },
  { key: 'crawler', label: 'Website Crawler', icon: Globe },
  { key: 'results', label: 'Results', icon: TableIcon },
  { key: 'export', label: 'Export', icon: Download },
  { key: 'history', label: 'Job History', icon: History },
  { key: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function App() {
  const [page, setPage] = useState<PageKey>('dashboard');
  const [dark, setDark] = useState(false);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobDetail | null>(null);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<StudioSettings>({
    default_timeout: '30',
    default_browser_mode: 'headless',
    default_concurrency: '4',
    max_pages: '20',
    output_format: 'json',
  });

  // Scrape form
  const [scrapeUrl, setScrapeUrl] = useState('https://quotes.toscrape.com/');
  const [scrapeMethod, setScrapeMethod] = useState<'fetcher' | 'stealthy'>('fetcher');
  const [cssSelector, setCssSelector] = useState('.quote .text::text');
  const [xpathSelector, setXpathSelector] = useState('');
  const [customFieldsRaw, setCustomFieldsRaw] = useState('');
  const [timeoutSec, setTimeoutSec] = useState(30);
  const [headless, setHeadless] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Crawl form
  const [crawlUrl, setCrawlUrl] = useState('https://quotes.toscrape.com/');
  const [allowedDomains, setAllowedDomains] = useState('');
  const [maxPages, setMaxPages] = useState(10);
  const [maxDepth, setMaxDepth] = useState(2);
  const [concurrency, setConcurrency] = useState(4);
  const [respectRobots, setRespectRobots] = useState(true);
  const [activeCrawlId, setActiveCrawlId] = useState<string | null>(null);

  // Results view
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'json' | 'preview'>('table');
  const [resultPage, setResultPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const refreshJobs = async () => {
    setLoadingJobs(true);
    try {
      const data = await api.listJobs();
      setJobs(data.jobs);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to load jobs');
    } finally {
      setLoadingJobs(false);
    }
  };

  useEffect(() => {
    refreshJobs();
    api.getSettings().then(setSettings).catch(() => {});
    const timer = setInterval(refreshJobs, 4000);
    return () => clearInterval(timer);
  }, []);

  const openJobResults = async (jobId: string) => {
    try {
      const detail = await api.getJob(jobId);
      setSelectedJob(detail);
      setResultPage(1);
      setPage('results');
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to load job details');
    }
  };

  const handleStartScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const customFields: Record<string, string> = {};
      if (customFieldsRaw.trim()) {
        customFieldsRaw.split('\n').forEach((line) => {
          const idx = line.indexOf(':');
          if (idx > 0) {
            customFields[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
          }
        });
      }
      const res = await api.startScrape({
        url: scrapeUrl,
        method: scrapeMethod,
        css_selector: cssSelector || undefined,
        xpath_selector: xpathSelector || undefined,
        custom_fields: customFields,
        timeout: timeoutSec,
        headless,
      });
      await refreshJobs();
      setTimeout(() => openJobResults(res.job_id), 1200);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to start scrape');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.startCrawl({
        start_url: crawlUrl,
        allowed_domains: allowedDomains.split(',').map((s) => s.trim()).filter(Boolean),
        max_pages: maxPages,
        max_depth: maxDepth,
        concurrency,
        respect_robots: respectRobots,
      });
      setActiveCrawlId(res.job_id);
      await refreshJobs();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to start crawl');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const total = jobs.length;
    const completed = jobs.filter((j) => j.status === 'completed').length;
    const failed = jobs.filter((j) => j.status === 'failed').length;
    const running = jobs.filter((j) => j.status === 'running').length;
    const records = jobs.reduce((acc, j) => acc + (j.records_count || 0), 0);
    return { total, completed, failed, running, records };
  }, [jobs]);

  const chartData = useMemo(
    () =>
      jobs.slice(0, 8).reverse().map((j) => ({
        name: j.id.slice(0, 6),
        records: j.records_count || 0,
      })),
    [jobs]
  );

  const filteredResults = useMemo(() => {
    const rows = selectedJob?.results || [];
    if (!searchTerm.trim()) return rows;
    const q = searchTerm.toLowerCase();
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }, [selectedJob, searchTerm]);

  const paginatedResults = filteredResults.slice((resultPage - 1) * pageSize, resultPage * pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-600 text-white">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight">Scrapling Studio</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Web Scraping Platform</p>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setPage(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold capitalize">{page.replace('-', ' ')}</h2>
          <div className="flex items-center gap-3">
            {loadingJobs && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}
            <button
              onClick={() => setDark(!dark)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Toggle theme"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto space-y-6">
          {errorMsg && (
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 flex justify-between items-center text-sm">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="font-semibold">Dismiss</button>
            </div>
          )}

          {page === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Jobs', value: stats.total, icon: Activity },
                  { label: 'Successful', value: stats.completed, icon: CheckCircle2 },
                  { label: 'Failed', value: stats.failed, icon: XCircle },
                  { label: 'Running', value: stats.running, icon: Clock },
                  { label: 'Extracted Records', value: stats.records, icon: FileJson },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.label} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-2">
                        <span>{c.label}</span>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="text-2xl font-bold">{c.value}</div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold">Scraping History (Records per Job)</h3>
                    <button
                      onClick={() => setPage('scrape')}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Quick Start Scrape
                    </button>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="records" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <h3 className="font-semibold mb-4">Recent Activity</h3>
                  {jobs.length === 0 ? (
                    <p className="text-sm text-slate-500">No jobs yet. Start a scrape to see activity.</p>
                  ) : (
                    <div className="space-y-3">
                      {jobs.slice(0, 5).map((j) => (
                        <div key={j.id} className="flex items-center justify-between text-sm border-b border-slate-100 dark:border-slate-800 pb-2">
                          <div className="truncate pr-2">
                            <div className="font-medium truncate">{j.url}</div>
                            <div className="text-xs text-slate-500">{j.method} • {j.status}</div>
                          </div>
                          <button onClick={() => openJobResults(j.id)} className="text-indigo-600 text-xs font-medium shrink-0">
                            View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {page === 'scrape' && (
            <form onSubmit={handleStartScrape} className="max-w-2xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-base font-semibold">New Single-Page Scrape</h3>
              <div>
                <label className="block text-sm font-medium mb-1">Website URL</label>
                <input
                  type="url"
                  required
                  value={scrapeUrl}
                  onChange={(e) => setScrapeUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  placeholder="https://example.com"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Scraping Method</label>
                  <select
                    value={scrapeMethod}
                    onChange={(e) => setScrapeMethod(e.target.value as 'fetcher' | 'stealthy')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="fetcher">Static HTTP (Fetcher)</option>
                    <option value="stealthy">Browser (StealthyFetcher)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Timeout (seconds)</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={timeoutSec}
                    onChange={(e) => setTimeoutSec(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">CSS Selector</label>
                  <input
                    type="text"
                    value={cssSelector}
                    onChange={(e) => setCssSelector(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    placeholder=".quote .text::text"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">XPath Selector (optional)</label>
                  <input
                    type="text"
                    value={xpathSelector}
                    onChange={(e) => setXpathSelector(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    placeholder="//h1/text()"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Custom Extraction Fields (one per line: field: css_selector)</label>
                <textarea
                  rows={3}
                  value={customFieldsRaw}
                  onChange={(e) => setCustomFieldsRaw(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  placeholder="quote: .quote .text::text&#10;author: .quote .author::text"
                />
              </div>
              {scrapeMethod === 'stealthy' && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={headless} onChange={(e) => setHeadless(e.target.checked)} />
                  Run browser in headless mode
                </label>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? 'Starting...' : 'Start Scraping'}
              </button>
            </form>
          )}

          {page === 'crawler' && (
            <form onSubmit={handleStartCrawl} className="max-w-2xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-base font-semibold">Multi-Page Website Crawler (Spider)</h3>
              <div>
                <label className="block text-sm font-medium mb-1">Starting URL</label>
                <input
                  type="url"
                  required
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Allowed Domains (comma-separated, optional)</label>
                <input
                  type="text"
                  value={allowedDomains}
                  onChange={(e) => setAllowedDomains(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  placeholder="quotes.toscrape.com"
                />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Max Pages</label>
                  <input type="number" min={1} max={200} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Max Depth</label>
                  <input type="number" min={1} max={10} value={maxDepth} onChange={(e) => setMaxDepth(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Concurrency</label>
                  <input type="number" min={1} max={16} value={concurrency} onChange={(e) => setConcurrency(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={respectRobots} onChange={(e) => setRespectRobots(e.target.checked)} />
                Respect robots.txt
              </label>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700">
                  Start Crawl
                </button>
                {activeCrawlId && (
                  <button
                    type="button"
                    onClick={() => api.cancelJob(activeCrawlId).then(refreshJobs)}
                    className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5" /> Cancel Crawl
                  </button>
                )}
              </div>
            </form>
          )}

          {page === 'results' && (
            <div className="space-y-4">
              {!selectedJob ? (
                <div className="p-8 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
                  Select a job from Job History or Dashboard to inspect its extracted records.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="font-semibold text-sm">{selectedJob.url}</div>
                      <div className="text-xs text-slate-500">
                        Status: {selectedJob.status} • Records: {selectedJob.records_count}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={(e) => { setSearchTerm(e.target.value); setResultPage(1); }}
                          placeholder="Filter records..."
                          className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </div>
                      <button
                        onClick={() => setViewMode('table')}
                        className={`px-3 py-1.5 rounded-lg border text-sm ${viewMode === 'table' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        Table
                      </button>
                      <button
                        onClick={() => setViewMode('json')}
                        className={`px-3 py-1.5 rounded-lg border text-sm ${viewMode === 'json' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        JSON
                      </button>
                      <button
                        onClick={() => setViewMode('preview')}
                        className={`px-3 py-1.5 rounded-lg border text-sm ${viewMode === 'preview' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        Page Preview
                      </button>
                    </div>
                  </div>

                  {viewMode === 'preview' ? (
                    <iframe
                      title="Page Preview"
                      srcDoc={selectedJob.page_html || '<p style="font-family:sans-serif;padding:16px;">No HTML preview available for this job. Run a new scrape to capture the page HTML.</p>'}
                      sandbox=""
                      className="w-full h-[600px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                    />
                  ) : viewMode === 'json' ? (
                    <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto max-h-[500px]">
                      {JSON.stringify(paginatedResults, null, 2)}
                    </pre>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase">
                          <tr>
                            <th className="px-4 py-3">#</th>
                            <th className="px-4 py-3">URL</th>
                            <th className="px-4 py-3">Title</th>
                            <th className="px-4 py-3">Extracted</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedResults.map((row, idx) => (
                            <tr key={idx} className="border-t border-slate-100 dark:border-slate-800">
                              <td className="px-4 py-3 text-slate-500">{(resultPage - 1) * pageSize + idx + 1}</td>
                              <td className="px-4 py-3 max-w-xs truncate">{String(row.url || '')}</td>
                              <td className="px-4 py-3 max-w-xs truncate">{String(row.title || '')}</td>
                              <td className="px-4 py-3 max-w-md truncate">{String(row.extracted ?? JSON.stringify(row))}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Page {resultPage} of {totalPages}</span>
                    <div className="flex gap-2">
                      <button disabled={resultPage <= 1} onClick={() => setResultPage((p) => p - 1)} className="px-3 py-1 rounded border disabled:opacity-40">Prev</button>
                      <button disabled={resultPage >= totalPages} onClick={() => setResultPage((p) => p + 1)} className="px-3 py-1 rounded border disabled:opacity-40">Next</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {page === 'export' && (
            <div className="max-w-xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-semibold">Export Job Results</h3>
              {jobs.length === 0 ? (
                <p className="text-sm text-slate-500">No jobs available to export.</p>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Select Job</label>
                    <select
                      value={selectedJob?.id || jobs[0]?.id || ''}
                      onChange={(e) => openJobResults(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>{j.url} ({j.records_count} records)</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['json', 'jsonl', 'csv', 'xml', 'markdown'].map((fmt) => {
                      const targetId = selectedJob?.id || jobs[0]?.id;
                      return (
                        <a
                          key={fmt}
                          href={targetId ? api.exportUrl(targetId, fmt) : '#'}
                          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 uppercase"
                        >
                          Download {fmt}
                        </a>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {page === 'history' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Job ID</th>
                    <th className="px-4 py-3">URL</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Records</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-4 py-3 font-mono text-xs">{j.id.slice(0, 8)}</td>
                      <td className="px-4 py-3 max-w-xs truncate">{j.url}</td>
                      <td className="px-4 py-3">{j.method}</td>
                      <td className="px-4 py-3">{j.status}</td>
                      <td className="px-4 py-3">{j.records_count}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => openJobResults(j.id)} className="text-indigo-600 font-medium text-xs">
                          View Results
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {page === 'settings' && (
            <div className="max-w-xl p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-semibold">Studio Settings</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Default Timeout (s)</label>
                  <input
                    type="number"
                    value={settings.default_timeout}
                    onChange={(e) => setSettings({ ...settings, default_timeout: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Default Concurrency</label>
                  <input
                    type="number"
                    value={settings.default_concurrency}
                    onChange={(e) => setSettings({ ...settings, default_concurrency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </div>
              <button
                onClick={() =>
                  api.updateSettings({
                    default_timeout: Number(settings.default_timeout),
                    default_concurrency: Number(settings.default_concurrency),
                  }).then(setSettings)
                }
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
              >
                Save Settings
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
