import { describe, expect, it } from 'vitest';
import {
  categorizeComponent,
  countGroupsByFilterCategory,
  filterGroupedComponents,
  getCategoryLabel,
  groupComponents,
  toFilterCategory,
} from '@/lib/dom/categorize';
import type { ScannedComponent } from '@/types';

describe('categorizeComponent', () => {
  it('categorizes c- tags as custom_lwc', () => {
    expect(categorizeComponent('c-account-banner')).toBe('custom_lwc');
  });

  it('categorizes lightning- tags as base_lwc', () => {
    expect(categorizeComponent('lightning-button')).toBe('base_lwc');
    expect(categorizeComponent('LIGHTNING-CARD')).toBe('base_lwc');
  });

  it('categorizes standard Salesforce platform prefixes as platform', () => {
    expect(categorizeComponent('force-highlights2')).toBe('platform');
    expect(categorizeComponent('flexipage-component2')).toBe('platform');
    expect(categorizeComponent('records-lwc-highlights-panel')).toBe('platform');
    expect(categorizeComponent('forcegenerated-adg-rollup_component')).toBe('platform');
    expect(categorizeComponent('runtime_sales_activities-activity-panel')).toBe('platform');
  });

  it('categorizes other valid namespaced custom elements as managed_package', () => {
    expect(categorizeComponent('acme-timeline-widget')).toBe('managed_package');
    expect(categorizeComponent('one-record-home-flexipage2')).toBe('managed_package');
  });

  it('categorizes Aura elements as aura', () => {
    expect(categorizeComponent('div', true)).toBe('aura');
  });

  it('categorizes malformed or non-custom tags as other', () => {
    expect(categorizeComponent('div')).toBe('other');
    expect(categorizeComponent('-invalid')).toBe('other');
  });
});

describe('getCategoryLabel & toFilterCategory', () => {
  it('maps categories to UI labels and 5 filter buckets', () => {
    expect(getCategoryLabel('custom_lwc')).toBe('Custom LWC');
    expect(getCategoryLabel('managed_package')).toBe('Managed Package');
    expect(getCategoryLabel('base_lwc')).toBe('Base Lightning');
    expect(getCategoryLabel('platform')).toBe('Standard Salesforce');
    expect(getCategoryLabel('aura')).toBe('Aura');
    expect(getCategoryLabel('other')).toBe('Other');

    expect(toFilterCategory('base_lwc')).toBe('standard_salesforce');
    expect(toFilterCategory('platform')).toBe('standard_salesforce');
    expect(toFilterCategory('custom_lwc')).toBe('custom_lwc');
  });
});

describe('groupComponents, countGroupsByFilterCategory & filterGroupedComponents', () => {
  const sampleComponents: ScannedComponent[] = [
    {
      id: 'comp-0',
      rawTag: 'lightning-button',
      namespace: 'lightning',
      name: 'button',
      displayName: 'lightning/button',
      category: 'base_lwc',
      kind: 'lwc',
      depth: 2,
      inShadowDom: false,
    },
    {
      id: 'comp-1',
      rawTag: 'lightning-button',
      namespace: 'lightning',
      name: 'button',
      displayName: 'lightning/button',
      category: 'base_lwc',
      kind: 'lwc',
      depth: 4,
      inShadowDom: true,
    },
    {
      id: 'comp-2',
      rawTag: 'c-account-banner',
      namespace: 'c',
      name: 'accountBanner',
      displayName: 'accountBanner',
      category: 'custom_lwc',
      kind: 'lwc',
      depth: 3,
      inShadowDom: false,
    },
    {
      id: 'comp-3',
      rawTag: 'acme-widget',
      namespace: 'acme',
      name: 'widget',
      displayName: 'acme/widget',
      category: 'managed_package',
      kind: 'custom_element',
      depth: 3,
      inShadowDom: true,
    },
  ];

  it('collapses duplicates with instance counts and tracks primaryId', () => {
    const grouped = groupComponents(sampleComponents);
    expect(grouped).toHaveLength(3);
    expect(grouped[0]).toMatchObject({
      displayName: 'lightning/button',
      count: 2,
      instanceIds: ['comp-0', 'comp-1'],
      primaryId: 'comp-0',
      inShadowDom: true,
      filterCategory: 'standard_salesforce',
    });
  });

  it('counts groups per filter category and filters by category and search query', () => {
    const grouped = groupComponents(sampleComponents);
    expect(countGroupsByFilterCategory(grouped)).toEqual({
      custom_lwc: 1,
      managed_package: 1,
      standard_salesforce: 1,
      aura: 0,
      other: 0,
    });

    expect(
      filterGroupedComponents(grouped, { activeCategory: 'custom_lwc' }).map((g) => g.displayName),
    ).toEqual(['accountBanner']);

    expect(
      filterGroupedComponents(grouped, { searchQuery: 'acme' }).map((g) => g.displayName),
    ).toEqual(['acme/widget']);

    expect(
      filterGroupedComponents(grouped, {
        searchQuery: 'button',
        activeCategory: 'managed_package',
      }),
    ).toEqual([]);
  });
});
