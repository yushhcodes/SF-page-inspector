import type { ComponentCategory, ComponentKind, ScannedComponent } from '@/types';

const PLATFORM_EXACT_PREFIXES = ['force-', 'flexipage-', 'records-', 'forcegenerated-'] as const;

const PLATFORM_UNDERSCORE_PREFIX = 'runtime_';

const VALID_CUSTOM_ELEMENT_PATTERN = /^[a-z][a-z0-9_]*-[a-z0-9_.-]*[a-z0-9_]$/;

export type FilterCategory =
  'custom_lwc' | 'managed_package' | 'standard_salesforce' | 'aura' | 'other';

export interface FilterCategoryOption {
  id: FilterCategory;
  label: string;
}

export const FILTER_CATEGORY_OPTIONS: readonly FilterCategoryOption[] = [
  { id: 'custom_lwc', label: 'Custom LWC' },
  { id: 'managed_package', label: 'Managed Package' },
  { id: 'standard_salesforce', label: 'Standard Salesforce' },
  { id: 'aura', label: 'Aura' },
  { id: 'other', label: 'Other' },
] as const;

export interface GroupedComponent {
  key: string;
  rawTag: string;
  namespace: string;
  name: string;
  displayName: string;
  category: ComponentCategory;
  filterCategory: FilterCategory;
  kind: ComponentKind;
  count: number;
  instanceIds: string[];
  primaryId: string;
  inShadowDom: boolean;
}

/**
 * Categorizes a Salesforce Lightning component by its tag name or Aura status.
 */
export function categorizeComponent(rawTag: string, isAura = false): ComponentCategory {
  if (isAura) {
    return 'aura';
  }

  const normalized = rawTag.trim().toLowerCase();
  if (!normalized.includes('-') || !VALID_CUSTOM_ELEMENT_PATTERN.test(normalized)) {
    return 'other';
  }

  if (normalized.startsWith('c-')) {
    return 'custom_lwc';
  }

  if (normalized.startsWith('lightning-')) {
    return 'base_lwc';
  }

  if (
    PLATFORM_EXACT_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    normalized.startsWith(PLATFORM_UNDERSCORE_PREFIX)
  ) {
    return 'platform';
  }

  return 'managed_package';
}

/**
 * Maps fine-grained component categories into the five UI filter categories.
 */
export function toFilterCategory(category: ComponentCategory): FilterCategory {
  switch (category) {
    case 'custom_lwc':
      return 'custom_lwc';
    case 'managed_package':
      return 'managed_package';
    case 'base_lwc':
    case 'platform':
      return 'standard_salesforce';
    case 'aura':
      return 'aura';
    case 'other':
      return 'other';
  }
}

/**
 * Returns a human-readable label for a component category.
 */
export function getCategoryLabel(category: ComponentCategory): string {
  switch (category) {
    case 'custom_lwc':
      return 'Custom LWC';
    case 'managed_package':
      return 'Managed Package';
    case 'base_lwc':
      return 'Base Lightning';
    case 'platform':
      return 'Standard Salesforce';
    case 'aura':
      return 'Aura';
    case 'other':
      return 'Other';
  }
}

/**
 * Builds the canonical grouping key for a scanned component.
 */
export function getComponentGroupKey(
  component: Pick<ScannedComponent, 'category' | 'rawTag' | 'displayName'>,
): string {
  return `${component.category}:${component.rawTag}:${component.displayName}`;
}

/**
 * Collapses duplicate scanned component instances into grouped entries with counts.
 */
export function groupComponents(components: readonly ScannedComponent[]): GroupedComponent[] {
  const groups = new Map<string, GroupedComponent>();

  for (const component of components) {
    const key = getComponentGroupKey(component);
    const existing = groups.get(key);
    if (existing !== undefined) {
      existing.count += 1;
      existing.instanceIds.push(component.id);
      existing.inShadowDom = existing.inShadowDom || component.inShadowDom;
      continue;
    }

    groups.set(key, {
      key,
      rawTag: component.rawTag,
      namespace: component.namespace,
      name: component.name,
      displayName: component.displayName,
      category: component.category,
      filterCategory: toFilterCategory(component.category),
      kind: component.kind,
      count: 1,
      instanceIds: [component.id],
      primaryId: component.id,
      inShadowDom: component.inShadowDom,
    });
  }

  return Array.from(groups.values());
}

/**
 * Counts unique component groups per filter category.
 */
export function countGroupsByFilterCategory(
  groups: readonly GroupedComponent[],
): Record<FilterCategory, number> {
  const counts: Record<FilterCategory, number> = {
    custom_lwc: 0,
    managed_package: 0,
    standard_salesforce: 0,
    aura: 0,
    other: 0,
  };

  for (const group of groups) {
    counts[group.filterCategory] += 1;
  }

  return counts;
}

/**
 * Filters grouped components by search query (name, rawTag, namespace) and active category filter.
 */
export function filterGroupedComponents(
  groups: readonly GroupedComponent[],
  options: {
    searchQuery?: string;
    activeCategory?: FilterCategory | 'all';
  } = {},
): GroupedComponent[] {
  const normalizedQuery = (options.searchQuery ?? '').trim().toLowerCase();
  const activeCategory = options.activeCategory ?? 'all';

  return groups.filter((group) => {
    if (activeCategory !== 'all' && group.filterCategory !== activeCategory) {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    return (
      group.displayName.toLowerCase().includes(normalizedQuery) ||
      group.rawTag.toLowerCase().includes(normalizedQuery) ||
      group.namespace.toLowerCase().includes(normalizedQuery)
    );
  });
}
