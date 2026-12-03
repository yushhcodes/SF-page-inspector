import { useEffect, useRef } from 'preact/hooks';
import { ComponentRow } from '@/ui/components/ComponentRow';
import type { GroupedComponent } from '@/lib/dom/categorize';

interface ComponentListProps {
  components: readonly GroupedComponent[];
  totalBeforeFilter: number;
  selectedKey: string | null;
  onResetFilters: () => void;
  onHoverComponent: (componentId: string) => void;
  onLeaveComponent: () => void;
  onSelectComponent: (component: GroupedComponent) => void;
}

export function ComponentList({
  components,
  totalBeforeFilter,
  selectedKey,
  onResetFilters,
  onHoverComponent,
  onLeaveComponent,
  onSelectComponent,
}: ComponentListProps) {
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (selectedKey === null || listRef.current === null) {
      return;
    }
    const items = listRef.current.querySelectorAll<HTMLLIElement>('[data-component-key]');
    for (const item of items) {
      if (item.getAttribute('data-component-key') === selectedKey) {
        if (typeof item.scrollIntoView === 'function') {
          item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        break;
      }
    }
  }, [selectedKey, components]);

  if (totalBeforeFilter === 0) {
    return (
      <div class="sfpi-empty-state">
        <p class="sfpi-empty-title">No components detected</p>
        <p class="sfpi-empty-sub">No Lightning or Aura components were found on this page.</p>
      </div>
    );
  }

  if (components.length === 0) {
    return (
      <div class="sfpi-empty-state">
        <p class="sfpi-empty-title">No matching components</p>
        <p class="sfpi-empty-sub">Try adjusting your search query or category filter.</p>
        <button type="button" class="sfpi-btn-ghost" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>
    );
  }

  return (
    <ul class="sfpi-list" ref={listRef} aria-label="Detected components">
      {components.map((component) => (
        <ComponentRow
          key={component.key}
          component={component}
          selected={selectedKey === component.key}
          onHover={onHoverComponent}
          onLeave={onLeaveComponent}
          onSelect={onSelectComponent}
        />
      ))}
    </ul>
  );
}
