import { ComponentRow } from '@/entrypoints/sidepanel/components/ComponentRow';
import type { GroupedComponent } from '@/lib/dom/categorize';

interface ComponentListProps {
  components: readonly GroupedComponent[];
  totalBeforeFilter: number;
  onResetFilters: () => void;
  onHoverComponent: (componentId: string) => void;
  onLeaveComponent: () => void;
  onSelectComponent: (componentId: string) => void;
}

export function ComponentList({
  components,
  totalBeforeFilter,
  onResetFilters,
  onHoverComponent,
  onLeaveComponent,
  onSelectComponent,
}: ComponentListProps) {
  if (totalBeforeFilter === 0) {
    return (
      <div class="status-banner">No Lightning or Aura components were detected on this page.</div>
    );
  }

  if (components.length === 0) {
    return (
      <div class="status-banner">
        <div>No components match the current search or category filter.</div>
        <button type="button" class="btn btn-secondary reset-btn" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>
    );
  }

  return (
    <ul class="raw-list" aria-label="Detected components">
      {components.map((component) => (
        <ComponentRow
          key={component.key}
          component={component}
          onHover={onHoverComponent}
          onLeave={onLeaveComponent}
          onSelect={onSelectComponent}
        />
      ))}
    </ul>
  );
}
