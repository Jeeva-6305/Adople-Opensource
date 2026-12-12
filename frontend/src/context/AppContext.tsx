import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AppSettings, HistoryEntry, OperationType } from '../types/firecrawl';
import { checkHealth } from '../services/firecrawlApi';

const SETTINGS_KEY = 'firecrawl_settings_v1';
const HISTORY_KEY = 'firecrawl_history_v1';
const MAX_HISTORY_ITEMS = 50;
const MAX_PREVIEW_CHARS = 8000;

export const DEFAULT_SETTINGS: AppSettings = {
  apiUrl: 'http://localhost:3002',
  defaultFormat: 'markdown',
  defaultTimeout: 30000,
  defaultCrawlLimit: 10,
  theme: 'system',
};

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetSettings: () => void;
  history: HistoryEntry[];
  addHistory: (entry: Omit<HistoryEntry, 'id' | 'timestamp'>) => void;
  deleteHistoryItem: (id: string) => void;
  clearHistory: () => void;
  connectionStatus: 'checking' | 'connected' | 'offline';
  connectionLatency: number | null;
  refreshConnection: () => Promise<void>;
  toasts: ToastItem[];
  showToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function truncatePreview(data: unknown): unknown {
  if (data === undefined || data === null) return undefined;
  try {
    const str = JSON.stringify(data);
    if (str.length <= MAX_PREVIEW_CHARS) return data;
    return { truncated: true, preview: str.slice(0, MAX_PREVIEW_CHARS) + '...' };
  } catch {
    return undefined;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [connectionLatency, setConnectionLatency] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const isDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', isDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const refreshConnection = useCallback(async () => {
    setConnectionStatus('checking');
    const res = await checkHealth(settings.apiUrl);
    setConnectionStatus(res.ok ? 'connected' : 'offline');
    setConnectionLatency(res.ok ? res.latencyMs : null);
  }, [settings.apiUrl]);

  useEffect(() => {
    refreshConnection();
    const timer = setInterval(refreshConnection, 30000);
    return () => clearInterval(timer);
  }, [refreshConnection]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
  }, []);

  const addHistory = useCallback((entry: Omit<HistoryEntry, 'id' | 'timestamp'>) => {
    setHistory((prev) => {
      const nextItem: HistoryEntry = {
        ...entry,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        responsePreview: truncatePreview(entry.responsePreview),
      };
      const next = [nextItem, ...prev].slice(0, MAX_HISTORY_ITEMS);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const deleteHistoryItem = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSettings,
        resetSettings,
        history,
        addHistory,
        deleteHistoryItem,
        clearHistory,
        connectionStatus,
        connectionLatency,
        refreshConnection,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export type { OperationType };
