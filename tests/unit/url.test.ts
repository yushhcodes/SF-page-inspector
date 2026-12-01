import { describe, expect, it } from 'vitest';
import { isSalesforceHost, isSalesforceUrl } from '@/lib/url';

describe('isSalesforceHost', () => {
  it('accepts approved Salesforce domains', () => {
    expect(isSalesforceHost('myorg.lightning.force.com')).toBe(true);
    expect(isSalesforceHost('myorg.my.salesforce.com')).toBe(true);
    expect(isSalesforceHost('myorg--dev.sandbox.lightning.force.com')).toBe(true);
    expect(isSalesforceHost('myorg--dev.sandbox.my.salesforce.com')).toBe(true);
    expect(isSalesforceHost('myorg.my.salesforce-setup.com')).toBe(true);
  });

  it('rejects non-Salesforce and spoofed hosts', () => {
    expect(isSalesforceHost('google.com')).toBe(false);
    expect(isSalesforceHost('evil-salesforce.com')).toBe(false);
    expect(isSalesforceHost('lightning.force.com.attacker.test')).toBe(false);
    expect(isSalesforceHost('')).toBe(false);
  });
});

describe('isSalesforceUrl', () => {
  it('requires https protocol and approved Salesforce host', () => {
    expect(
      isSalesforceUrl(
        'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
      ),
    ).toBe(true);
    expect(
      isSalesforceUrl(
        'http://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
      ),
    ).toBe(false);
    expect(isSalesforceUrl('chrome://extensions')).toBe(false);
    expect(isSalesforceUrl('not-a-url')).toBe(false);
  });
});
