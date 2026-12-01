import { describe, expect, it } from 'vitest';
import { categorizeComponent, getCategoryLabel } from '@/lib/dom/categorize';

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

describe('getCategoryLabel', () => {
  it('returns readable labels for every category', () => {
    expect(getCategoryLabel('custom_lwc')).toBe('Custom LWC');
    expect(getCategoryLabel('managed_package')).toBe('Managed Package');
    expect(getCategoryLabel('base_lwc')).toBe('Base Lightning');
    expect(getCategoryLabel('platform')).toBe('Standard Salesforce');
    expect(getCategoryLabel('aura')).toBe('Aura');
    expect(getCategoryLabel('other')).toBe('Other');
  });
});
