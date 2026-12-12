import axios, { AxiosError } from 'axios';
import type {
  BatchScrapeRequest,
  BatchScrapeStartResponse,
  BatchScrapeStatusResponse,
  CrawlRequest,
  CrawlStartResponse,
  CrawlStatusResponse,
  MapRequest,
  MapResponse,
  ScrapeRequest,
  ScrapeResponse,
  SearchRequest,
  SearchResponse,
} from '../types/firecrawl';

const DEFAULT_TIMEOUT = 60000;

function getBaseUrl(customUrl?: string): string {
  const trimmed = customUrl?.trim();
  if (!trimmed || trimmed === 'http://localhost:3002' || trimmed === 'http://localhost:3002/') {
    return '/api';
  }
  return trimmed.replace(/\/+$/, '');
}

export function extractErrorMessage(err: unknown): string {
  if (axios.isCancel(err)) {
    return 'Request was cancelled.';
  }
  if (err instanceof AxiosError) {
    if (err.code === 'ECONNABORTED') {
      return 'Request timed out. Try increasing the timeout in settings.';
    }
    if (!err.response) {
      return 'Cannot connect to Firecrawl backend. Make sure Docker / API is running.';
    }
    const data = err.response.data as { error?: string; message?: string } | undefined;
    return data?.error || data?.message || `HTTP ${err.response.status}: ${err.response.statusText}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'An unexpected error occurred.';
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function checkHealth(apiUrl?: string, signal?: AbortSignal): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const start = performance.now();
  try {
    const res = await axios.get<{ status?: string }>(`${getBaseUrl(apiUrl)}/health/liveness`, {
      timeout: 5000,
      signal,
    });
    const latencyMs = Math.round(performance.now() - start);
    if (res.data?.status === 'ok') {
      return { ok: true, latencyMs, message: 'Connected' };
    }
    return { ok: false, latencyMs, message: 'Unexpected health response' };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    return { ok: false, latencyMs, message: extractErrorMessage(err) };
  }
}

export async function scrapeUrl(
  payload: ScrapeRequest,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<ScrapeResponse> {
  const res = await axios.post<ScrapeResponse>(`${getBaseUrl(apiUrl)}/v2/scrape`, payload, {
    timeout: payload.timeout || DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function startCrawl(
  payload: CrawlRequest,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<CrawlStartResponse> {
  const res = await axios.post<CrawlStartResponse>(`${getBaseUrl(apiUrl)}/v2/crawl`, payload, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function getCrawlStatus(
  jobId: string,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<CrawlStatusResponse> {
  const res = await axios.get<CrawlStatusResponse>(`${getBaseUrl(apiUrl)}/v2/crawl/${jobId}`, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function cancelCrawl(
  jobId: string,
  apiUrl?: string
): Promise<{ status?: string; success?: boolean }> {
  const res = await axios.delete(`${getBaseUrl(apiUrl)}/v2/crawl/${jobId}`, {
    timeout: 15000,
  });
  return res.data;
}

export async function mapWebsite(
  payload: MapRequest,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<MapResponse> {
  const res = await axios.post<MapResponse>(`${getBaseUrl(apiUrl)}/v2/map`, payload, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function startBatchScrape(
  payload: BatchScrapeRequest,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<BatchScrapeStartResponse> {
  const res = await axios.post<BatchScrapeStartResponse>(`${getBaseUrl(apiUrl)}/v2/batch/scrape`, payload, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function getBatchScrapeStatus(
  jobId: string,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<BatchScrapeStatusResponse> {
  const res = await axios.get<BatchScrapeStatusResponse>(`${getBaseUrl(apiUrl)}/v2/batch/scrape/${jobId}`, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}

export async function searchWeb(
  payload: SearchRequest,
  apiUrl?: string,
  signal?: AbortSignal
): Promise<SearchResponse> {
  const res = await axios.post<SearchResponse>(`${getBaseUrl(apiUrl)}/v2/search`, payload, {
    timeout: DEFAULT_TIMEOUT,
    signal,
  });
  return res.data;
}
