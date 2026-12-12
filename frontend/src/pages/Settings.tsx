import { useState } from 'react';
import { CheckCircle2, Loader2, RotateCcw, Server, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { checkHealth } from '../services/firecrawlApi';
import type { ScrapeFormat, ThemeMode } from '../types/firecrawl';

export function Settings() {
  const { settings, updateSettings, resetSettings, refreshConnection, showToast } = useApp();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleTest = async () => {
    setTesting(true);
    const res = await checkHealth(settings.apiUrl);
    setTestResult({ ok: res.ok, message: `${res.message} (${res.latencyMs}ms)` });
    setTesting(false);
    await refreshConnection();
    showToast(res.ok ? 'success' : 'error', res.ok ? 'Backend connected' : res.message);
  };

  const handleReset = () => {
    resetSettings();
    setTestResult(null);
    showToast('info', 'Settings reset to defaults');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Configure your local Firecrawl connection and defaults.
        </p>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900 space-y-5">
        <div>
          <label className="block text-xs font-medium text-neutral-500 mb-1.5">Firecrawl Backend API URL</label>
          <div className="flex gap-2">
            <input
              type="url"
              value={settings.apiUrl}
              onChange={(e) => updateSettings({ apiUrl: e.target.value })}
              className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-mono dark:border-neutral-700 dark:bg-neutral-950"
            />
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Server className="h-3.5 w-3.5" />}
              Test Connection
            </button>
          </div>
          {testResult && (
            <div
              className={`mt-2 flex items-center gap-1.5 text-xs ${
                testResult.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {testResult.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
              {testResult.message}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Default Format</label>
            <select
              value={settings.defaultFormat}
              onChange={(e) => updateSettings({ defaultFormat: e.target.value as ScrapeFormat })}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            >
              <option value="markdown">Markdown</option>
              <option value="html">HTML</option>
              <option value="rawHtml">Raw HTML</option>
              <option value="links">Links</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Default Timeout (ms)</label>
            <input
              type="number"
              min={1000}
              max={120000}
              step={1000}
              value={settings.defaultTimeout}
              onChange={(e) => updateSettings({ defaultTimeout: Number(e.target.value) || 30000 })}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Default Crawl Limit</label>
            <input
              type="number"
              min={1}
              max={1000}
              value={settings.defaultCrawlLimit}
              onChange={(e) => updateSettings({ defaultCrawlLimit: Number(e.target.value) || 10 })}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-500 mb-1.5">Theme</label>
          <select
            value={settings.theme}
            onChange={(e) => updateSettings({ theme: e.target.value as ThemeMode })}
            className="w-48 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-950"
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Settings
          </button>
        </div>
      </div>
    </div>
  );
}
