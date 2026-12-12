import { Sparkles, AlertTriangle } from 'lucide-react';

export function Extract() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Extract</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          Structured LLM data extraction.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
        <div className="space-y-2 text-sm">
          <div className="font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> AI Model Provider Required
          </div>
          <p className="text-xs leading-relaxed">
            In this self-hosted Firecrawl build, standalone <code className="font-mono">/v2/extract</code> is not
            enabled, and AI-backed structured extraction requires configuring an LLM provider in your backend
            environment (such as <code className="font-mono">OPENAI_API_KEY</code>,{' '}
            <code className="font-mono">OPENAI_BASE_URL</code>, or <code className="font-mono">OLLAMA_BASE_URL</code>).
          </p>
          <p className="text-xs opacity-80">
            Basic Scrape, Crawl, Map, and Batch Scrape work without any AI provider or paid API keys.
          </p>
        </div>
      </div>
    </div>
  );
}
