import { describe, expect, it } from 'vitest';
import { isSalesforceHost, isSalesforceId, isSalesforceUrl, parseLightningUrl } from '@/lib/url';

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

describe('isSalesforceUrl & isSalesforceId', () => {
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

  it('validates 15- and 18-char Salesforce IDs', () => {
    expect(isSalesforceId('001000000000001')).toBe(true);
    expect(isSalesforceId('001000000000001AAA')).toBe(true);
    expect(isSalesforceId('Account')).toBe(false);
  });
});

describe('parseLightningUrl', () => {
  it('parses standard and custom object record pages', () => {
    expect(
      parseLightningUrl(
        'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
      ),
    ).toEqual({
      ok: true,
      data: {
        url: 'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
        host: 'myorg.lightning.force.com',
        pageType: 'record',
        objectApiName: 'Account',
        recordId: '001000000000001AAA',
      },
    });

    expect(
      parseLightningUrl(
        'https://myorg--dev.sandbox.lightning.force.com/lightning/r/Custom_Project__c/a00000000000001AAA/view',
      ),
    ).toEqual({
      ok: true,
      data: {
        url: 'https://myorg--dev.sandbox.lightning.force.com/lightning/r/Custom_Project__c/a00000000000001AAA/view',
        host: 'myorg--dev.sandbox.lightning.force.com',
        pageType: 'record',
        objectApiName: 'Custom_Project__c',
        recordId: 'a00000000000001AAA',
      },
    });
  });

  it('parses object-omitted record URLs and related list URLs', () => {
    expect(
      parseLightningUrl('https://myorg.lightning.force.com/lightning/r/001000000000001/view'),
    ).toMatchObject({
      ok: true,
      data: {
        pageType: 'record',
        objectApiName: null,
        recordId: '001000000000001',
      },
    });

    expect(
      parseLightningUrl(
        'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/related/Contacts/view',
      ),
    ).toMatchObject({
      ok: true,
      data: {
        pageType: 'record',
        objectApiName: 'Account',
        recordId: '001000000000001AAA',
      },
    });
  });

  it('parses list views, object home, home, app pages, setup, and app builder', () => {
    expect(
      parseLightningUrl(
        'https://myorg.lightning.force.com/lightning/o/Opportunity/list?filterName=Recent',
      ),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'list', objectApiName: 'Opportunity', recordId: null },
    });

    expect(
      parseLightningUrl('https://myorg.lightning.force.com/lightning/o/Contact/home'),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'object_home', objectApiName: 'Contact', recordId: null },
    });

    expect(
      parseLightningUrl('https://myorg.lightning.force.com/lightning/page/home'),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'home', objectApiName: null, recordId: null },
    });

    expect(
      parseLightningUrl('https://myorg.lightning.force.com/lightning/n/Custom_Tab'),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'app_page', objectApiName: null, recordId: null },
    });

    expect(
      parseLightningUrl(
        'https://myorg.my.salesforce-setup.com/lightning/setup/ObjectManager/Account/Details/view',
      ),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'setup', objectApiName: 'Account', recordId: null },
    });

    expect(
      parseLightningUrl(
        'https://myorg.lightning.force.com/visualEditor/appBuilder.app?id=0M0000000000001',
      ),
    ).toMatchObject({
      ok: true,
      data: { pageType: 'app_builder', objectApiName: null, recordId: null },
    });
  });

  it('returns NOT_SALESFORCE_TAB error for non-Salesforce URLs', () => {
    const result = parseLightningUrl(
      'https://example.com/lightning/r/Account/001000000000001AAA/view',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_SALESFORCE_TAB');
    }
  });
});
