export type ScrapeFormat =
  | 'markdown'
  | 'html'
  | 'rawHtml'
  | 'links'
  | 'screenshot';

export interface ScrapeRequest {
  url: string;
  formats?: ScrapeFormat[];
  onlyMainContent?: boolean;
  timeout?: number;
  waitFor?: number;
}

export interface ScrapeMetadata {
  title?: string;
  description?: string;
  language?: string;
  sourceURL?: string;
  statusCode?: number;
  [key: string]: unknown;
}

export interface ScrapeData {
  markdown?: string;
  html?: string;
  rawHtml?: string;
  links?: string[];
  screenshot?: string;
  metadata?: ScrapeMetadata;
  [key: string]: unknown;
}

export interface ScrapeResponse {
  success: boolean;
  data?: ScrapeData;
  error?: string;
  code?: string;
}

export interface CrawlRequest {
  url: string;
  limit?: number;
  includePaths?: string[];
  excludePaths?: string[];
  scrapeOptions?: {
    formats?: ScrapeFormat[];
    onlyMainContent?: boolean;
  };
}

export interface CrawlStartResponse {
  success: boolean;
  id?: string;
  url?: string;
  error?: string;
}

export interface CrawlStatusResponse {
  success?: boolean;
  status: 'scraping' | 'completed' | 'failed' | 'cancelled';
  total: number;
  completed: number;
  creditsUsed?: number;
  expiresAt?: string;
  next?: string;
  data: ScrapeData[];
  error?: string;
}

export interface MapRequest {
  url: string;
  search?: string;
  limit?: number;
}

export interface MapLinkItem {
  url: string;
  title?: string;
  description?: string;
}

export interface MapResponse {
  success: boolean;
  links?: Array<string | MapLinkItem>;
  error?: string;
}

export interface BatchScrapeRequest {
  urls: string[];
  formats?: ScrapeFormat[];
  onlyMainContent?: boolean;
}

export interface BatchScrapeStartResponse {
  success: boolean;
  id?: string;
  url?: string;
  error?: string;
}

export interface BatchScrapeStatusResponse {
  success?: boolean;
  status: 'scraping' | 'completed' | 'failed' | 'cancelled';
  total: number;
  completed: number;
  data: ScrapeData[];
  error?: string;
}

export interface SearchRequest {
  query: string;
  limit?: number;
}

export interface SearchResponse {
  success: boolean;
  data?: unknown[];
  error?: string;
}

export type OperationType = 'scrape' | 'crawl' | 'map' | 'batch';

export interface HistoryEntry {
  id: string;
  type: OperationType;
  url: string;
  timestamp: string;
  status: 'success' | 'error';
  durationMs: number;
  summary: string;
  responsePreview?: unknown;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AppSettings {
  apiUrl: string;
  defaultFormat: ScrapeFormat;
  defaultTimeout: number;
  defaultCrawlLimit: number;
  theme: ThemeMode;
}
