import { FILTER_CATEGORY_OPTIONS, type FilterCategory } from '@/lib/dom/categorize';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeCategory: FilterCategory | 'all';
  onCategoryChange: (category: FilterCategory | 'all') => void;
  totalUnique: number;
  countsByCategory: Record<FilterCategory, number>;
}

export function FilterBar({
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  totalUnique,
  countsByCategory,
}: FilterBarProps) {
  return (
    <section class="filter-bar" aria-label="Filter components">
      <div class="search-row">
        <input
          type="search"
          class="search-input"
          value={searchQuery}
          onInput={(event) => {
            onSearchChange(event.currentTarget.value);
          }}
          placeholder="Search components by name or tag…"
          aria-label="Search components"
        />
      </div>

      <div class="chip-row" role="group" aria-label="Filter by component category">
        <button
          type="button"
          class={`chip${activeCategory === 'all' ? ' active' : ''}`}
          aria-pressed={activeCategory === 'all'}
          onClick={() => {
            onCategoryChange('all');
          }}
        >
          All ({totalUnique})
        </button>

        {FILTER_CATEGORY_OPTIONS.map((option) => {
          const count = countsByCategory[option.id];
          const isActive = activeCategory === option.id;
          return (
            <button
              key={option.id}
              type="button"
              class={`chip${isActive ? ' active' : ''}`}
              aria-pressed={isActive}
              onClick={() => {
                onCategoryChange(isActive ? 'all' : option.id);
              }}
            >
              {option.label} ({count})
            </button>
          );
        })}
      </div>
    </section>
  );
}
