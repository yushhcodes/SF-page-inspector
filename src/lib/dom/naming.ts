import type { ParsedComponentName } from '@/types';

/**
 * Converts a kebab-case component name segment into camelCase.
 */
export function kebabToCamelCase(value: string): string {
  const parts = value
    .trim()
    .toLowerCase()
    .split('-')
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return '';
  }

  return parts
    .map((part, index) => {
      if (index === 0) {
        return part;
      }
      return `${part.charAt(0).toUpperCase()}${part.slice(1)}`;
    })
    .join('');
}

/**
 * Parses a custom element tag name into namespace, camelCase component name, and display name.
 * - `c-my-component` -> namespace `c`, name `myComponent`, displayName `myComponent`
 * - `ns-my-widget` -> namespace `ns`, name `myWidget`, displayName `ns/myWidget`
 */
export function parseComponentTagName(tagName: string): ParsedComponentName {
  const rawTag = tagName.trim().toLowerCase();
  const firstDashIndex = rawTag.indexOf('-');

  if (firstDashIndex <= 0 || firstDashIndex === rawTag.length - 1) {
    return {
      rawTag,
      namespace: '',
      name: rawTag,
      displayName: rawTag,
    };
  }

  const namespace = rawTag.slice(0, firstDashIndex);
  const localPart = rawTag.slice(firstDashIndex + 1);
  const name = kebabToCamelCase(localPart) || localPart;

  if (namespace === 'c') {
    return {
      rawTag,
      namespace,
      name,
      displayName: name,
    };
  }

  return {
    rawTag,
    namespace,
    name,
    displayName: `${namespace}/${name}`,
  };
}

/**
 * Derives a clean display name for an Aura element from `data-aura-class` or `data-aura-rendered-by`.
 */
export function parseAuraComponentName(
  auraClass: string | null,
  auraRenderedBy: string | null,
): { name: string; displayName: string; rawTag: string } {
  const cleanedClass = auraClass?.trim() ?? '';
  if (cleanedClass.length > 0) {
    const primaryToken = cleanedClass.split(/\s+/)[0] ?? cleanedClass;
    return {
      rawTag: primaryToken,
      name: primaryToken,
      displayName: cleanedClass,
    };
  }

  const cleanedRenderedBy = auraRenderedBy?.trim() ?? '';
  if (cleanedRenderedBy.length > 0) {
    return {
      rawTag: 'aura-component',
      name: `aura:${cleanedRenderedBy}`,
      displayName: `Aura (${cleanedRenderedBy})`,
    };
  }

  return {
    rawTag: 'aura-component',
    name: 'auraComponent',
    displayName: 'Aura Component',
  };
}
