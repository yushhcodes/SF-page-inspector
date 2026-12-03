import { ComponentRow } from '@/ui/components/ComponentRow';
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
    <ul class="sfpi-list" aria-label="Detected components">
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
