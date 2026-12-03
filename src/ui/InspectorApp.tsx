import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  countGroupsByFilterCategory,
  filterGroupedComponents,
  getComponentGroupKey,
  groupComponents,
  type FilterCategory,
  type GroupedComponent,
} from '@/lib/dom/categorize';
import { isSalesforceUrl } from '@/lib/url';
import type { PageContext, ScanResult, ScannedComponent } from '@/types';
import {
  ComponentDetailCard,
  type SelectedComponentDetails,
} from '@/ui/components/ComponentDetailCard';
import { ComponentList } from '@/ui/components/ComponentList';
import { ExportMenu } from '@/ui/components/ExportMenu';
import { FilterBar } from '@/ui/components/FilterBar';
import {
  BrandIcon,
  CloseIcon,
  CrosshairIcon,
  ExpandIcon,
  MinimizeIcon,
  MoonIcon,
  RefreshIcon,
  SunIcon,
  TrashIcon,
} from '@/ui/components/Icons';
import { PageHeader } from '@/ui/components/PageHeader';

export type ComponentsState =
  | { status: 'loading' }
  | { status: 'ready'; result: ScanResult }
  | { status: 'error'; message: string };

export interface InspectorDataSource {
  getInitialUrl: () => Promise<string | null>;
  scanCurrentPage: () => Promise<{ ok: true; data: ScanResult } | { ok: false; message: string }>;
  fetchPageContext: (tabUrl: string) => Promise<PageContext | null>;
  clearCache: () => Promise<{ ok: true } | { ok: false; message: string }>;
  highlight: (componentId: string, scrollIntoView: boolean) => void;
  clearHighlight: () => void;
  setInspectMode: (enabled: boolean) => void;
  subscribeUpdates: (handlers: {
    onComponentsUpdated: (result: ScanResult) => void;
    onUrlChanged: (url: string) => void;
    onFullRefresh: () => void;
    onComponentIdentified: (component: ScannedComponent | null, inspectCancelled?: boolean) => void;
  }) => () => void;
}

interface InspectorAppProps {
  mode: 'overlay' | 'panel';
  dataSource: InspectorDataSource;
  onClose?: () => void;
}

type ThemeMode = 'light' | 'dark';

const DEFAULT_WIDTH = 400;
const MIN_WIDTH = 340;
const MAX_WIDTH = 620;
const VIEWPORT_MARGIN = 14;
const THEME_STORAGE_KEY = 'sfpi:settings:theme';

function getSystemTheme(): ThemeMode {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function InspectorApp({ mode, dataSource, onClose }: InspectorAppProps) {
  const [componentsState, setComponentsState] = useState<ComponentsState>({ status: 'loading' });
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [contextLoading, setContextLoading] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<FilterCategory | 'all'>('all');
  const [minimized, setMinimized] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeMode>(getSystemTheme);
  const [inspectMode, setInspectMode] = useState<boolean>(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedFallback, setSelectedFallback] = useState<ScannedComponent | null>(null);

  // Floating overlay geometry (only used in 'overlay' mode)
  const [panelWidth, setPanelWidth] = useState<number>(DEFAULT_WIDTH);
  const [position, setPosition] = useState<{ top: number; right: number }>({
    top: VIEWPORT_MARGIN,
    right: VIEWPORT_MARGIN,
  });

  const activeUrlRef = useRef<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const filteredKeysRef = useRef<Set<string>>(new Set());

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 2400);
  }, []);

  const refresh = useCallback(async () => {
    setComponentsState({ status: 'loading' });
    setContextLoading(true);

    const initialUrl = await dataSource.getInitialUrl();
    activeUrlRef.current = initialUrl;

    if (initialUrl === null || !isSalesforceUrl(initialUrl)) {
      setComponentsState({
        status: 'error',
        message: 'Open a Salesforce Lightning page to inspect its anatomy.',
      });
      setPageContext(null);
      setContextLoading(false);
      return;
    }

    const [scanOutcome, contextOutcome] = await Promise.all([
      dataSource.scanCurrentPage(),
      dataSource.fetchPageContext(initialUrl),
    ]);

    if (scanOutcome.ok) {
      setComponentsState({ status: 'ready', result: scanOutcome.data });
    } else {
      setComponentsState({ status: 'error', message: scanOutcome.message });
    }

    setPageContext(contextOutcome);
    setContextLoading(false);
  }, [dataSource]);

  const handleClearCache = useCallback(async () => {
    const outcome = await dataSource.clearCache();
    if (outcome.ok) {
      showNotice('Cache cleared');
      await refresh();
    } else {
      showNotice(outcome.message);
    }
  }, [dataSource, refresh, showNotice]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        void chrome.storage.local.set({ [THEME_STORAGE_KEY]: next });
      } catch {
        // Ignore storage errors outside extension contexts
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      void chrome.storage.local.get(THEME_STORAGE_KEY).then((stored) => {
        const saved = stored[THEME_STORAGE_KEY];
        if (saved === 'light' || saved === 'dark') {
          setTheme(saved);
        }
      });
    } catch {
      // Ignore storage errors outside extension contexts
    }
  }, []);

  const toggleInspectMode = useCallback(() => {
    setInspectMode((prev) => {
      const next = !prev;
      dataSource.setInspectMode(next);
      return next;
    });
  }, [dataSource]);

  const disableInspectMode = useCallback(() => {
    setInspectMode(false);
    dataSource.setInspectMode(false);
  }, [dataSource]);

  useEffect(() => {
    void refresh();

    const unsubscribe = dataSource.subscribeUpdates({
      onComponentsUpdated: (updatedScan) => {
        setComponentsState({ status: 'ready', result: updatedScan });
        if (updatedScan.url !== activeUrlRef.current && isSalesforceUrl(updatedScan.url)) {
          activeUrlRef.current = updatedScan.url;
          setContextLoading(true);
          void dataSource.fetchPageContext(updatedScan.url).then((nextContext) => {
            setPageContext(nextContext);
            setContextLoading(false);
          });
        }
      },
      onUrlChanged: (nextUrl) => {
        if (nextUrl !== activeUrlRef.current) {
          activeUrlRef.current = nextUrl;
          setSelectedKey(null);
          setSelectedFallback(null);
          void refresh();
        }
      },
      onFullRefresh: () => {
        void refresh();
      },
      onComponentIdentified: (component, inspectCancelled) => {
        if (inspectCancelled === true) {
          setInspectMode(false);
        }
        if (component !== null) {
          const key = getComponentGroupKey(component);
          setSelectedKey(key);
          setSelectedFallback(component);
          if (!filteredKeysRef.current.has(key)) {
            setSearchQuery('');
            setActiveCategory('all');
          }
        }
      },
    });

    return () => {
      unsubscribe();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      dataSource.setInspectMode(false);
      dataSource.clearHighlight();
    };
  }, [dataSource, refresh]);

  // Clear highlight and inspect mode when minimized
  useEffect(() => {
    if (minimized) {
      setInspectMode(false);
      dataSource.setInspectMode(false);
      dataSource.clearHighlight();
    }
  }, [dataSource, minimized]);

  // Drag handler on the floating header bar
  const handleHeaderPointerDown = useCallback(
    (event: PointerEvent) => {
      if (mode !== 'overlay' || event.button !== 0) {
        return;
      }
      const target = event.target;
      if (target instanceof Element && target.closest('button') !== null) {
        return;
      }

      event.preventDefault();
      const startX = event.clientX;
      const startY = event.clientY;
      const startTop = position.top;
      const startRight = position.right;

      const handleMove = (moveEvent: PointerEvent): void => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - 120);
        const maxRight = Math.max(
          VIEWPORT_MARGIN,
          window.innerWidth - Math.min(panelWidth, window.innerWidth - 28),
        );

        const nextTop = Math.min(maxTop, Math.max(VIEWPORT_MARGIN, startTop + dy));
        const nextRight = Math.min(maxRight, Math.max(VIEWPORT_MARGIN, startRight - dx));
        setPosition({ top: nextTop, right: nextRight });
      };

      const handleUp = (): void => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [mode, panelWidth, position.right, position.top],
  );

  // Left-edge resize handler
  const handleResizePointerDown = useCallback(
    (event: PointerEvent) => {
      if (mode !== 'overlay' || event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startWidth = panelWidth;

      const handleMove = (moveEvent: PointerEvent): void => {
        const dx = startX - moveEvent.clientX;
        const viewportMax = Math.max(
          MIN_WIDTH,
          window.innerWidth - position.right - VIEWPORT_MARGIN,
        );
        const clamped = Math.min(
          Math.min(MAX_WIDTH, viewportMax),
          Math.max(MIN_WIDTH, startWidth + dx),
        );
        setPanelWidth(clamped);
      };

      const handleUp = (): void => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [mode, panelWidth, position.right],
  );

  const scanResult = componentsState.status === 'ready' ? componentsState.result : null;

  const grouped = useMemo(
    () => (scanResult !== null ? groupComponents(scanResult.components) : []),
    [scanResult],
  );

  const countsByCategory = useMemo(() => countGroupsByFilterCategory(grouped), [grouped]);

  const filteredComponents = useMemo(
    () =>
      filterGroupedComponents(grouped, {
        searchQuery,
        activeCategory,
      }),
    [activeCategory, grouped, searchQuery],
  );

  filteredKeysRef.current = useMemo(
    () => new Set(filteredComponents.map((group) => group.key)),
    [filteredComponents],
  );

  const selectedDetails = useMemo<SelectedComponentDetails | null>(() => {
    if (selectedKey === null) {
      return null;
    }
    const matchedGroup = grouped.find((group) => group.key === selectedKey);
    if (matchedGroup !== undefined) {
      return {
        name: matchedGroup.name,
        displayName: matchedGroup.displayName,
        rawTag: matchedGroup.rawTag,
        namespace: matchedGroup.namespace,
        category: matchedGroup.category,
        count: matchedGroup.count,
        inShadowDom: matchedGroup.inShadowDom,
      };
    }
    if (selectedFallback !== null && getComponentGroupKey(selectedFallback) === selectedKey) {
      return {
        name: selectedFallback.name,
        displayName: selectedFallback.displayName,
        rawTag: selectedFallback.rawTag,
        namespace: selectedFallback.namespace,
        category: selectedFallback.category,
        count: 1,
        inShadowDom: selectedFallback.inShadowDom,
      };
    }
    return null;
  }, [grouped, selectedFallback, selectedKey]);

  const handleSelectRow = useCallback(
    (component: GroupedComponent) => {
      setSelectedKey(component.key);
      dataSource.highlight(component.primaryId, true);
    },
    [dataSource],
  );

  if (mode === 'overlay' && minimized) {
    return (
      <div
        class="sfpi-pill-dock"
        data-theme={theme}
        style={{
          top: `${String(position.top)}px`,
          right: `${String(position.right)}px`,
        }}
      >
        <button
          type="button"
          class="sfpi-dock-btn"
          onClick={() => {
            setMinimized(false);
          }}
          title="Expand SF Page Inspector"
          aria-label="Expand SF Page Inspector"
        >
          <span class="sfpi-brand-mark">
            <BrandIcon size={20} />
          </span>
          <span class="sfpi-dock-title">SF Page Inspector</span>
          {scanResult !== null && <span class="sfpi-pill sfpi-pill-accent">{grouped.length}</span>}
          <ExpandIcon />
        </button>
        {onClose !== undefined && (
          <button
            type="button"
            class="sfpi-dock-close"
            onClick={onClose}
            aria-label="Close SF Page Inspector"
            title="Close"
          >
            <CloseIcon />
          </button>
        )}
      </div>
    );
  }

  const overlayStyle =
    mode === 'overlay'
      ? {
          top: `${String(position.top)}px`,
          right: `${String(position.right)}px`,
          width: `${String(panelWidth)}px`,
          height: `calc(100vh - ${String(position.top + VIEWPORT_MARGIN)}px)`,
        }
      : undefined;

  return (
    <aside
      class={mode === 'overlay' ? 'sfpi-shell sfpi-shell-overlay' : 'sfpi-shell sfpi-shell-panel'}
      data-theme={theme}
      style={overlayStyle}
      role={mode === 'overlay' ? 'dialog' : 'region'}
      aria-label="SF Page Inspector"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          if (inspectMode) {
            event.stopPropagation();
            disableInspectMode();
            return;
          }
          if (mode === 'overlay' && onClose !== undefined) {
            event.stopPropagation();
            onClose();
          }
        }
      }}
    >
      {mode === 'overlay' && (
        <div
          class="sfpi-resize-handle"
          onPointerDown={handleResizePointerDown}
          title="Drag to resize panel"
          aria-hidden="true"
        />
      )}

      <header
        class={`sfpi-header${mode === 'overlay' ? ' sfpi-draggable' : ''}`}
        onPointerDown={handleHeaderPointerDown}
      >
        <div class="sfpi-brand">
          <span class="sfpi-brand-mark">
            <BrandIcon size={22} />
          </span>
          <div class="sfpi-brand-text">
            <h1 class="sfpi-title">SF Page Inspector</h1>
          </div>
        </div>

        <div class="sfpi-toolbar">
          <button
            type="button"
            class={`sfpi-inspect-btn${inspectMode ? ' active' : ''}`}
            onClick={toggleInspectMode}
            disabled={componentsState.status !== 'ready'}
            aria-pressed={inspectMode}
            aria-label="Inspect page component"
            title={
              inspectMode
                ? 'Inspect mode active — hover page elements, click to select (Esc to stop)'
                : 'Inspect element on page'
            }
          >
            <CrosshairIcon />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            class="sfpi-icon-btn"
            onClick={() => void refresh()}
            disabled={componentsState.status === 'loading'}
            aria-label="Rescan page"
            title="Rescan page"
          >
            <RefreshIcon spinning={componentsState.status === 'loading'} />
          </button>

          <button
            type="button"
            class="sfpi-icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>

          <ExportMenu
            pageContext={pageContext}
            scanResult={scanResult}
            disabled={scanResult === null}
          />

          <button
            type="button"
            class="sfpi-icon-btn"
            onClick={() => void handleClearCache()}
            disabled={contextLoading}
            aria-label="Clear cached layout metadata"
            title="Clear cached layout metadata"
          >
            <TrashIcon />
          </button>

          {mode === 'overlay' && (
            <button
              type="button"
              class="sfpi-icon-btn"
              onClick={() => {
                setMinimized(true);
              }}
              aria-label="Minimize inspector"
              title="Minimize to corner pill"
            >
              <MinimizeIcon />
            </button>
          )}

          {mode === 'overlay' && onClose !== undefined && (
            <button
              type="button"
              class="sfpi-icon-btn sfpi-icon-btn-close"
              onClick={onClose}
              aria-label="Close inspector"
              title="Close (Esc)"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </header>

      {inspectMode && (
        <div class="sfpi-inspect-banner" role="status" aria-live="polite">
          <span>Hover any element on the page to outline · Click to select · Esc to exit</span>
        </div>
      )}

      {notice !== null && (
        <div class="sfpi-toast" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      <PageHeader context={pageContext} loading={contextLoading} />

      {selectedDetails !== null && (
        <ComponentDetailCard
          component={selectedDetails}
          orgHost={pageContext?.orgHost ?? null}
          onClose={() => {
            setSelectedKey(null);
            setSelectedFallback(null);
            dataSource.clearHighlight();
          }}
        />
      )}

      {componentsState.status === 'loading' && (
        <div class="sfpi-loading-state" role="status" aria-live="polite" aria-busy="true">
          <span class="sfpi-pulse-dot" aria-hidden="true" />
          <span>Scanning Lightning page DOM…</span>
        </div>
      )}

      {componentsState.status === 'error' && (
        <div class="sfpi-alert sfpi-alert-error sfpi-alert-padded" role="alert">
          {componentsState.message}
        </div>
      )}

      {componentsState.status === 'ready' && (
        <div class="sfpi-body">
          <FilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            totalUnique={grouped.length}
            countsByCategory={countsByCategory}
          />

          <div class="sfpi-summary">
            <span>
              {filteredComponents.length} of {grouped.length} unique ·{' '}
              {scanResult?.components.length ?? 0} instances
              {componentsState.result.truncated ? ' · limit reached' : ''}
            </span>
            {(searchQuery.length > 0 || activeCategory !== 'all') && (
              <button
                type="button"
                class="sfpi-link-btn"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
              >
                Reset
              </button>
            )}
          </div>

          <div class="sfpi-scroll-area">
            <ComponentList
              components={filteredComponents}
              totalBeforeFilter={grouped.length}
              selectedKey={selectedKey}
              onResetFilters={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              onHoverComponent={(id) => {
                dataSource.highlight(id, false);
              }}
              onLeaveComponent={() => {
                dataSource.clearHighlight();
              }}
              onSelectComponent={handleSelectRow}
            />
          </div>
        </div>
      )}
    </aside>
  );
}
