import type { ComponentCategory } from '@/types';

const PLATFORM_EXACT_PREFIXES = ['force-', 'flexipage-', 'records-', 'forcegenerated-'] as const;

const PLATFORM_UNDERSCORE_PREFIX = 'runtime_';

const VALID_CUSTOM_ELEMENT_PATTERN = /^[a-z][a-z0-9_]*-[a-z0-9_.-]*[a-z0-9_]$/;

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
