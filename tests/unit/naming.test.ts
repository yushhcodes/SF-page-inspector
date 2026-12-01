import { describe, expect, it } from 'vitest';
import { kebabToCamelCase, parseAuraComponentName, parseComponentTagName } from '@/lib/dom/naming';

describe('kebabToCamelCase', () => {
  it('converts multi-word kebab-case to camelCase', () => {
    expect(kebabToCamelCase('my-component')).toBe('myComponent');
    expect(kebabToCamelCase('account-health-banner')).toBe('accountHealthBanner');
  });

  it('handles single words and whitespace', () => {
    expect(kebabToCamelCase('card')).toBe('card');
    expect(kebabToCamelCase('  Record-Detail  ')).toBe('recordDetail');
  });

  it('handles empty strings', () => {
    expect(kebabToCamelCase('')).toBe('');
  });
});

describe('parseComponentTagName', () => {
  it('drops c- prefix for org custom LWCs and preserves namespace', () => {
    expect(parseComponentTagName('c-my-component')).toEqual({
      rawTag: 'c-my-component',
      namespace: 'c',
      name: 'myComponent',
      displayName: 'myComponent',
    });
  });

  it('formats managed package components as namespace/componentName', () => {
    expect(parseComponentTagName('ACME-TIMELINE-WIDGET')).toEqual({
      rawTag: 'acme-timeline-widget',
      namespace: 'acme',
      name: 'timelineWidget',
      displayName: 'acme/timelineWidget',
    });
  });

  it('parses base and platform Salesforce components consistently', () => {
    expect(parseComponentTagName('lightning-button')).toEqual({
      rawTag: 'lightning-button',
      namespace: 'lightning',
      name: 'button',
      displayName: 'lightning/button',
    });

    expect(parseComponentTagName('runtime_sales_activities-activity-panel')).toEqual({
      rawTag: 'runtime_sales_activities-activity-panel',
      namespace: 'runtime_sales_activities',
      name: 'activityPanel',
      displayName: 'runtime_sales_activities/activityPanel',
    });
  });

  it('handles tags without a valid namespace separator', () => {
    expect(parseComponentTagName('div')).toEqual({
      rawTag: 'div',
      namespace: '',
      name: 'div',
      displayName: 'div',
    });
  });
});

describe('parseAuraComponentName', () => {
  it('uses data-aura-class when present', () => {
    expect(parseAuraComponentName('forceChatterFeed cLegacyWidget', '101:0')).toEqual({
      rawTag: 'forceChatterFeed',
      name: 'forceChatterFeed',
      displayName: 'forceChatterFeed cLegacyWidget',
    });
  });

  it('falls back to data-aura-rendered-by when class is missing', () => {
    expect(parseAuraComponentName(null, '42:0')).toEqual({
      rawTag: 'aura-component',
      name: 'aura:42:0',
      displayName: 'Aura (42:0)',
    });
  });
});
