import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ApiDocs() {
  const { settings, showToast } = useApp();
  const baseUrl = settings.apiUrl.replace(/\/+$/, '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCode = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('info', 'Copied snippet');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const examples = [
    {
      id: 'scrape-ps',
      title: 'POST /v2/scrape (PowerShell)',
      code: `Invoke-RestMethod -Uri "${baseUrl}/v2/scrape" -Method POST -ContentType "application/json" -Body '{"url": "https://example.com", "formats": ["markdown"], "onlyMainContent": true}'`,
    },
    {
      id: 'scrape-curl',
      title: 'POST /v2/scrape (cURL)',
      code: `curl -X POST "${baseUrl}/v2/scrape" \\\n  -H "Content-Type: application/json" \\\n  -d '{"url": "https://example.com", "formats": ["markdown"]}'`,
    },
    {
      id: 'scrape-py',
      title: 'POST /v2/scrape (Python)',
      code: `import requests\n\nres = requests.post(\n    "${baseUrl}/v2/scrape",\n    json={"url": "https://example.com", "formats": ["markdown"]}\n)\nprint(res.json())`,
    },
    {
      id: 'crawl-curl',
      title: 'POST /v2/crawl (cURL)',
      code: `curl -X POST "${baseUrl}/v2/crawl" \\\n  -H "Content-Type: application/json" \\\n  -d '{"url": "https://example.com", "limit": 10}'`,
    },
    {
      id: 'map-curl',
      title: 'POST /v2/map (cURL)',
      code: `curl -X POST "${baseUrl}/v2/map" \\\n  -H "Content-Type: application/json" \\\n  -d '{"url": "https://example.com", "limit": 100}'`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">API Documentation</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Local endpoint examples targeting <code className="font-mono text-orange-500">{baseUrl}</code>.
        </p>
      </div>

      <div className="space-y-4">
        {examples.map((ex) => (
          <div
            key={ex.id}
            className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden"
          >
            <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <span className="text-xs font-semibold">{ex.title}</span>
              <button
                type="button"
                onClick={() => copyCode(ex.id, ex.code)}
                className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              >
                {copiedId === ex.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
            </div>
            <pre className="p-4 text-xs font-mono overflow-x-auto text-neutral-800 dark:text-neutral-200">
              {ex.code}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
