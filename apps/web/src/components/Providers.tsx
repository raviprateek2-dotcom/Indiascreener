'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { NumberGrouping } from '@/lib/format';

interface AppContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  grouping: NumberGrouping;
  toggleGrouping: () => void;
}

const AppContext = createContext<AppContextValue>({
  theme: 'light',
  toggleTheme: () => {},
  grouping: 'en-IN',
  toggleGrouping: () => {},
});

export function useAppSettings() {
  return useContext(AppContext);
}

function HashRedirector() {
  const router = useRouter();
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    if (hash.startsWith('#company/')) {
      const sym = hash.slice('#company/'.length).split('?')[0];
      if (sym) router.replace(`/company/${encodeURIComponent(sym.toUpperCase())}`);
    } else if (hash === '#screens') {
      router.replace('/screens');
    } else if (hash === '#companies') {
      router.replace('/companies');
    } else if (hash === '#status') {
      router.replace('/status');
    } else if (hash === '#feed' || hash === '#bulk-deals') {
      router.replace('/markets');
    }
  }, [router]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
        },
      })
  );
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [grouping, setGrouping] = useState<NumberGrouping>('en-IN');

  useEffect(() => {
    const saved = localStorage.getItem('rhea_theme_mode');
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const initial: 'light' | 'dark' = saved === 'dark' || (!saved && prefersDark) ? 'dark' : 'light';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);

    const savedGroup = localStorage.getItem('indiscreener_num_grouping');
    if (savedGroup === 'en-US') setGrouping('en-US');
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('rhea_theme_mode', next);
      return next;
    });
  };

  const toggleGrouping = () => {
    setGrouping((prev) => {
      const next: NumberGrouping = prev === 'en-IN' ? 'en-US' : 'en-IN';
      localStorage.setItem('indiscreener_num_grouping', next);
      return next;
    });
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AppContext.Provider value={{ theme, toggleTheme, grouping, toggleGrouping }}>
        <HashRedirector />
        {children}
      </AppContext.Provider>
    </QueryClientProvider>
  );
}
