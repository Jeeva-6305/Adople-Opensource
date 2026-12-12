import { Link } from 'react-router-dom';
import { Activity, ArrowRight, CheckCircle2, Flame, Globe, Map as MapIcon, Server, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Dashboard() {
  const { settings, history, connectionStatus, connectionLatency } = useApp();

  const totalRequests = history.length;
  const successCount = history.filter((h) => h.status === 'success').length;
  const errorCount = history.filter((h) => h.status === 'error').length;
  const recent = history.slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Self-hosted Firecrawl dashboard connected to your local backend.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span>Backend Status</span>
            <Server className="h-4 w-4 text-orange-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-500'
                  : connectionStatus === 'checking'
                  ? 'bg-amber-500'
                  : 'bg-red-500'
              }`}
            />
            <span className="text-lg font-semibold capitalize">{connectionStatus}</span>
          </div>
          <p className="mt-1 text-xs text-neutral-500 truncate font-mono">
            {settings.apiUrl}
            {connectionLatency !== null ? ` • ${connectionLatency}ms` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span>Total Requests</span>
            <Activity className="h-4 w-4 text-orange-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">{totalRequests}</div>
          <p className="mt-1 text-xs text-neutral-500">Recorded in local history</p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span>Successful</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{successCount}</div>
          <p className="mt-1 text-xs text-neutral-500">Completed without error</p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span>Failed</span>
            <XCircle className="h-4 w-4 text-red-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-red-600 dark:text-red-400">{errorCount}</div>
          <p className="mt-1 text-xs text-neutral-500">Returned an error</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/scrape"
          className="group rounded-xl border border-neutral-200 bg-white p-5 hover:border-orange-400 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500 transition-colors"
        >
          <div className="flex items-center justify-between">
            <div className="h-9 w-9 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Flame className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:text-orange-500 transition-colors" />
          </div>
          <h2 className="mt-3 font-semibold">Scrape a URL</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Extract clean Markdown, HTML, links, or screenshots from any webpage.
          </p>
        </Link>

        <Link
          to="/crawl"
          className="group rounded-xl border border-neutral-200 bg-white p-5 hover:border-orange-400 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500 transition-colors"
        >
          <div className="flex items-center justify-between">
            <div className="h-9 w-9 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Globe className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:text-orange-500 transition-colors" />
          </div>
          <h2 className="mt-3 font-semibold">Crawl a Website</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Recursively crawl pages with depth/limit controls and live job polling.
          </p>
        </Link>

        <Link
          to="/map"
          className="group rounded-xl border border-neutral-200 bg-white p-5 hover:border-orange-400 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500 transition-colors"
        >
          <div className="flex items-center justify-between">
            <div className="h-9 w-9 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <MapIcon className="h-5 w-5" />
            </div>
            <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:text-orange-500 transition-colors" />
          </div>
          <h2 className="mt-3 font-semibold">Map URLs</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Discover all accessible URLs on a domain and export them as CSV or JSON.
          </p>
        </Link>
      </div>

      {/* Recent Activity + Getting Started */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent Activity</h2>
            <Link to="/history" className="text-xs text-orange-500 hover:underline">
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="py-8 text-center text-sm text-neutral-500">
              No requests yet. Try scraping <span className="font-mono">https://example.com</span>.
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {recent.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="uppercase text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                        {item.type}
                      </span>
                      <span className="truncate font-mono text-xs">{item.url}</span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5 truncate">{item.summary}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`text-xs font-medium ${
                        item.status === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {item.status}
                    </span>
                    <div className="text-[11px] text-neutral-400">{item.durationMs}ms</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="font-semibold mb-3">Getting Started</h2>
          <ol className="space-y-2.5 text-xs text-neutral-600 dark:text-neutral-400 list-decimal list-inside">
            <li>Ensure your Firecrawl Docker stack is running on port <code className="font-mono text-orange-500">3002</code>.</li>
            <li>Verify the top bar shows <strong className="text-neutral-900 dark:text-neutral-100">API Connected</strong>.</li>
            <li>Open <Link to="/scrape" className="text-orange-500 hover:underline">Scrape</Link> to test <code className="font-mono">https://example.com</code>.</li>
            <li>Use <Link to="/crawl" className="text-orange-500 hover:underline">Crawl</Link>, <Link to="/map" className="text-orange-500 hover:underline">Map</Link>, or <Link to="/batch" className="text-orange-500 hover:underline">Batch Scrape</Link> for multi-page jobs.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
