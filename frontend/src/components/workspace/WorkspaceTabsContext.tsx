"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";

export interface WorkspaceTab {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  iconType?: "stock" | "route" | "compare" | "screen" | "fund" | "commodity";
  symbol?: string;
  price?: string;
  dayChangePct?: number;
  isPinned?: boolean;
  closable?: boolean;
}

interface WorkspaceTabsContextType {
  tabs: WorkspaceTab[];
  activeTabId: string;
  isTabModeEnabled: boolean;
  toggleTabMode: () => void;
  openTab: (
    tab: Omit<WorkspaceTab, "id"> & { id?: string },
    options?: { activate?: boolean }
  ) => void;
  closeTab: (tabId: string) => void;
  selectTab: (tabId: string) => void;
  closeOtherTabs: (tabId: string) => void;
  closeAllTabs: () => void;
  pinTab: (tabId: string) => void;
  reorderTabs: (startIndex: number, endIndex: number) => void;
  updateTabPrice: (
    symbol: string,
    price: string,
    dayChangePct?: number
  ) => void;
}

const STORAGE_KEY = "thescreener:workspace-tabs-v2";
const MODE_KEY = "thescreener:workspace-mode-enabled";

const DEFAULT_TABS: WorkspaceTab[] = [
  {
    id: "route-markets",
    title: "Markets Overview",
    href: "/",
    iconType: "route",
    closable: false,
  },
];

const WorkspaceTabsContext = createContext<WorkspaceTabsContextType | null>(null);

function generateTabId(href: string): string {
  const clean = href.split("?")[0].replace(/\/$/, "") || "/";
  if (clean.startsWith("/stocks/")) {
    return `stock-${clean.replace("/stocks/", "").toLowerCase()}`;
  }
  if (clean.startsWith("/funds/")) {
    return `fund-${clean.replace("/funds/", "").toLowerCase()}`;
  }
  return `route-${clean.replace(/^\//, "").replace(/\//g, "-") || "home"}`;
}

export function WorkspaceTabsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [isTabModeEnabled, setIsTabModeEnabled] = useState<boolean>(true);
  const [tabs, setTabs] = useState<WorkspaceTab[]>(DEFAULT_TABS);
  const [activeTabId, setActiveTabId] = useState<string>("route-markets");
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Restore saved tabs from localStorage on mount
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(MODE_KEY);
      if (savedMode !== null) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sync external localStorage state on mount
        setIsTabModeEnabled(savedMode === "true");
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceTab[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTabs(parsed);
        }
      }
    } catch {
      // Best-effort recovery
    }
    setHydrated(true);
  }, []);

  // Save tabs to localStorage whenever they change
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tabs));
      localStorage.setItem(MODE_KEY, String(isTabModeEnabled));
    } catch {
      // Storage quota exceeded or private browsing
    }
  }, [tabs, isTabModeEnabled, hydrated]);

  // Sync active tab with current URL pathname
  useEffect(() => {
    if (!hydrated || !pathname) return;

    const currentId = generateTabId(pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync active tab with Next.js pathname
    setActiveTabId(currentId);

    // If visiting a stock/page that is not in tabs yet, add it automatically
    setTabs((prev) => {
      const exists = prev.some((t) => t.id === currentId);
      if (exists) return prev;

      let title = "Page";
      let iconType: WorkspaceTab["iconType"] = "route";
      let symbol: string | undefined;

      if (pathname.startsWith("/stocks/")) {
        symbol = pathname.replace("/stocks/", "").toUpperCase();
        title = symbol;
        iconType = "stock";
      } else if (pathname === "/screener") {
        title = "Screener";
        iconType = "screen";
      } else if (pathname === "/compare") {
        title = "Compare Studio";
        iconType = "compare";
      } else if (pathname === "/commodities") {
        title = "Commodities";
        iconType = "commodity";
      } else if (pathname === "/funds") {
        title = "Mutual Funds";
        iconType = "fund";
      } else if (pathname === "/") {
        title = "Markets";
        iconType = "route";
      }

      const newTab: WorkspaceTab = {
        id: currentId,
        title,
        symbol,
        href: pathname,
        iconType,
        closable: pathname !== "/",
      };

      // Cap at maximum 10 tabs to maintain high performance
      const updated = [...prev, newTab];
      return updated.length > 10 ? [prev[0], ...updated.slice(-9)] : updated;
    });
  }, [pathname, hydrated]);

  const toggleTabMode = useCallback(() => {
    setIsTabModeEnabled((prev) => !prev);
  }, []);

  const openTab = useCallback(
    (
      tabData: Omit<WorkspaceTab, "id"> & { id?: string },
      options: { activate?: boolean } = { activate: true }
    ) => {
      const id = tabData.id || generateTabId(tabData.href);

      setTabs((prev) => {
        const existingIdx = prev.findIndex((t) => t.id === id);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = { ...updated[existingIdx], ...tabData, id };
          return updated;
        }
        const newTab: WorkspaceTab = {
          ...tabData,
          id,
          closable: tabData.closable ?? true,
        };
        const next = [...prev, newTab];
        return next.length > 10 ? [prev[0], ...next.slice(-9)] : next;
      });

      if (options.activate !== false) {
        setActiveTabId(id);
        router.push(tabData.href);
      }
    },
    [router]
  );

  const selectTab = useCallback(
    (tabId: string) => {
      const target = tabs.find((t) => t.id === tabId);
      if (target) {
        setActiveTabId(tabId);
        router.push(target.href);
      }
    },
    [tabs, router]
  );

  const closeTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const targetIdx = prev.findIndex((t) => t.id === tabId);
        if (targetIdx < 0) return prev;

        const nextTabs = prev.filter((t) => t.id !== tabId);

        // If closing active tab, activate nearest adjacent tab
        if (activeTabId === tabId) {
          const newActiveIdx = Math.max(0, targetIdx - 1);
          const nextActive = nextTabs[newActiveIdx];
          if (nextActive) {
            setActiveTabId(nextActive.id);
            router.push(nextActive.href);
          }
        }
        return nextTabs;
      });
    },
    [activeTabId, router]
  );

  const closeOtherTabs = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        const target = prev.find((t) => t.id === tabId);
        if (!target) return prev;
        const homeTab = prev.find((t) => t.id === "route-markets") || DEFAULT_TABS[0];
        return target.id === homeTab.id ? [homeTab] : [homeTab, target];
      });
      selectTab(tabId);
    },
    [selectTab]
  );

  const closeAllTabs = useCallback(() => {
    const homeTab = DEFAULT_TABS[0];
    setTabs([homeTab]);
    setActiveTabId(homeTab.id);
    router.push(homeTab.href);
  }, [router]);

  const pinTab = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t))
    );
  }, []);

  const reorderTabs = useCallback((startIndex: number, endIndex: number) => {
    setTabs((prev) => {
      const result = Array.from(prev);
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);
      return result;
    });
  }, []);

  const updateTabPrice = useCallback(
    (symbol: string, price: string, dayChangePct?: number) => {
      setTabs((prev) =>
        prev.map((t) =>
          t.symbol?.toUpperCase() === symbol.toUpperCase()
            ? { ...t, price, dayChangePct }
            : t
        )
      );
    },
    []
  );

  const value = useMemo(
    () => ({
      tabs,
      activeTabId,
      isTabModeEnabled,
      toggleTabMode,
      openTab,
      closeTab,
      selectTab,
      closeOtherTabs,
      closeAllTabs,
      pinTab,
      reorderTabs,
      updateTabPrice,
    }),
    [
      tabs,
      activeTabId,
      isTabModeEnabled,
      toggleTabMode,
      openTab,
      closeTab,
      selectTab,
      closeOtherTabs,
      closeAllTabs,
      pinTab,
      reorderTabs,
      updateTabPrice,
    ]
  );

  return (
    <WorkspaceTabsContext.Provider value={value}>
      {children}
    </WorkspaceTabsContext.Provider>
  );
}

const FALLBACK_CONTEXT: WorkspaceTabsContextType = {
  tabs: DEFAULT_TABS,
  activeTabId: "route-markets",
  isTabModeEnabled: false,
  toggleTabMode: () => {},
  openTab: (tab) => {
    if (typeof window !== "undefined" && tab.href) {
      window.location.href = tab.href;
    }
  },
  closeTab: () => {},
  selectTab: () => {},
  closeOtherTabs: () => {},
  closeAllTabs: () => {},
  pinTab: () => {},
  reorderTabs: () => {},
  updateTabPrice: () => {},
};

export function useWorkspaceTabs() {
  const context = useContext(WorkspaceTabsContext);
  return context || FALLBACK_CONTEXT;
}
