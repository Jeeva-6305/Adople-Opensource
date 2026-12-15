export interface JobSummary {
  id: string;
  job_type: 'scrape' | 'crawl';
  url: string;
  method: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  created_at: string;
  started_at?: string;
  completed_at?: string;
  records_count: number;
  error?: string | null;
}

export interface JobDetail extends JobSummary {
  config: Record<string, unknown>;
  results: Array<Record<string, unknown>>;
  page_html?: string;
}

export interface StudioSettings {
  default_timeout: string;
  default_browser_mode: string;
  default_concurrency: string;
  max_pages: string;
  output_format: string;
}

const API_BASE = '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string; service: string }>('/health'),
  listJobs: () => request<{ jobs: JobSummary[] }>('/api/jobs'),
  getJob: (id: string) => request<JobDetail>(`/api/jobs/${id}`),
  cancelJob: (id: string) => request<{ job_id: string; cancelled: boolean }>(`/api/jobs/${id}/cancel`, { method: 'POST' }),
  startScrape: (payload: {
    url: string;
    method: 'fetcher' | 'stealthy';
    css_selector?: string;
    xpath_selector?: string;
    custom_fields?: Record<string, string>;
    timeout: number;
    headless: boolean;
  }) => request<{ job_id: string; status: string }>('/api/scrape', { method: 'POST', body: JSON.stringify(payload) }),
  startCrawl: (payload: {
    start_url: string;
    allowed_domains: string[];
    max_pages: number;
    max_depth: number;
    concurrency: number;
    respect_robots: boolean;
  }) => request<{ job_id: string; status: string }>('/api/crawl', { method: 'POST', body: JSON.stringify(payload) }),
  exportUrl: (jobId: string, format: string) => `/api/export/${jobId}?format=${encodeURIComponent(format)}`,
  getSettings: () => request<StudioSettings>('/api/settings'),
  updateSettings: (payload: Record<string, unknown>) =>
    request<StudioSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
};
