import { FILTER_CATEGORY_OPTIONS, type FilterCategory } from '@/lib/dom/categorize';
import { CloseIcon, SearchIcon } from '@/ui/components/Icons';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeCategory: FilterCategory | 'all';
  onCategoryChange: (category: FilterCategory | 'all') => void;
  totalUnique: number;
  countsByCategory: Record<FilterCategory, number>;
}

const SHORT_LABELS: Record<FilterCategory, string> = {
  custom_lwc: 'Custom LWC',
  managed_package: 'Managed',
  standard_salesforce: 'Standard',
  aura: 'Aura',
  other: 'Other',
};

export function FilterBar({
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  totalUnique,
  countsByCategory,
}: FilterBarProps) {
  return (
    <section class="sfpi-filters" aria-label="Filter components">
      <div class="sfpi-search-wrap">
        <span class="sfpi-search-icon">
          <SearchIcon />
        </span>
        <input
          type="search"
          class="sfpi-search-input"
          value={searchQuery}
          onInput={(event) => {
            onSearchChange(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && searchQuery.length > 0) {
              event.stopPropagation();
              onSearchChange('');
            }
          }}
          placeholder="Filter components by name or tag…"
          aria-label="Search components"
        />
        {searchQuery.length > 0 && (
          <button
            type="button"
            class="sfpi-search-clear"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => {
              onSearchChange('');
            }}
          >
            <CloseIcon />
          </button>
        )}
      </div>

      <div class="sfpi-chip-row" role="group" aria-label="Filter by component category">
        <button
          type="button"
          class={`sfpi-chip${activeCategory === 'all' ? ' active' : ''}`}
          aria-pressed={activeCategory === 'all'}
          onClick={() => {
            onCategoryChange('all');
          }}
        >
          <span>All</span>
          <span class="sfpi-chip-count">{totalUnique}</span>
        </button>

        {FILTER_CATEGORY_OPTIONS.map((option) => {
          const count = countsByCategory[option.id];
          const isActive = activeCategory === option.id;
          return (
            <button
              key={option.id}
              type="button"
              class={`sfpi-chip${isActive ? ' active' : ''}${count === 0 && !isActive ? ' empty' : ''}`}
              aria-pressed={isActive}
              aria-label={`${option.label} (${String(count)})`}
              title={`${option.label} (${String(count)})`}
              onClick={() => {
                onCategoryChange(isActive ? 'all' : option.id);
              }}
            >
              <span>{SHORT_LABELS[option.id]}</span>
              <span class="sfpi-chip-count">{count}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
