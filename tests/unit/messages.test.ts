import { describe, expect, it } from 'vitest';
import {
  isAckData,
  isPageContext,
  isScanResult,
  parseExtensionMessage,
  parseResultResponse,
} from '@/lib/messages';

describe('parseExtensionMessage', () => {
  it('accepts valid messages', () => {
    expect(parseExtensionMessage({ type: 'GET_COMPONENTS' })).toEqual({
      ok: true,
      data: { type: 'GET_COMPONENTS' },
    });

    expect(
      parseExtensionMessage({
        type: 'HIGHLIGHT',
        payload: { componentId: 'comp-1', scrollIntoView: true },
      }),
    ).toEqual({
      ok: true,
      data: { type: 'HIGHLIGHT', payload: { componentId: 'comp-1', scrollIntoView: true } },
    });

    expect(
      parseExtensionMessage({
        type: 'HIGHLIGHT',
        payload: { componentId: 'comp-1', scrollIntoView: 'yes' },
      }).ok,
    ).toBe(false);

    expect(
      parseExtensionMessage({
        type: 'GET_PAGE_CONTEXT',
        payload: { tabUrl: 'https://example.lightning.force.com/lightning/page/home' },
      }),
    ).toEqual({
      ok: true,
      data: {
        type: 'GET_PAGE_CONTEXT',
        payload: { tabUrl: 'https://example.lightning.force.com/lightning/page/home' },
      },
    });

    expect(parseExtensionMessage({ type: 'TOGGLE_OVERLAY' })).toEqual({
      ok: true,
      data: { type: 'TOGGLE_OVERLAY' },
    });

    expect(
      parseExtensionMessage({
        type: 'PAGE_URL_CHANGED',
        payload: { url: 'https://example.lightning.force.com/lightning/r/Account/001/view' },
      }),
    ).toEqual({
      ok: true,
      data: {
        type: 'PAGE_URL_CHANGED',
        payload: { url: 'https://example.lightning.force.com/lightning/r/Account/001/view' },
      },
    });

    expect(
      parseExtensionMessage({
        type: 'SET_INSPECT_MODE',
        payload: { enabled: true },
      }),
    ).toEqual({
      ok: true,
      data: {
        type: 'SET_INSPECT_MODE',
        payload: { enabled: true },
      },
    });

    expect(
      parseExtensionMessage({
        type: 'COMPONENT_IDENTIFIED',
        payload: {
          component: {
            id: 'comp-0',
            rawTag: 'c-account-card',
            namespace: 'c',
            name: 'accountCard',
            displayName: 'accountCard',
            category: 'custom_lwc',
            kind: 'lwc',
            depth: 1,
            inShadowDom: false,
          },
        },
      }),
    ).toEqual({
      ok: true,
      data: {
        type: 'COMPONENT_IDENTIFIED',
        payload: {
          component: {
            id: 'comp-0',
            rawTag: 'c-account-card',
            namespace: 'c',
            name: 'accountCard',
            displayName: 'accountCard',
            category: 'custom_lwc',
            kind: 'lwc',
            depth: 1,
            inShadowDom: false,
          },
        },
      },
    });

    expect(
      parseExtensionMessage({
        type: 'COMPONENT_IDENTIFIED',
        payload: { component: null, inspectCancelled: true },
      }),
    ).toEqual({
      ok: true,
      data: {
        type: 'COMPONENT_IDENTIFIED',
        payload: { component: null, inspectCancelled: true },
      },
    });
  });

  it('rejects null, primitives, unknown types, and malformed payloads', () => {
    expect(parseExtensionMessage(null).ok).toBe(false);
    expect(parseExtensionMessage('GET_COMPONENTS').ok).toBe(false);
    expect(parseExtensionMessage({ type: 'UNKNOWN_TYPE' }).ok).toBe(false);
    expect(parseExtensionMessage({ type: 'HIGHLIGHT', payload: { componentId: 123 } }).ok).toBe(
      false,
    );
    expect(parseExtensionMessage({ type: 'GET_PAGE_CONTEXT' }).ok).toBe(false);
    expect(parseExtensionMessage({ type: 'PAGE_URL_CHANGED', payload: { url: 42 } }).ok).toBe(
      false,
    );
    expect(
      parseExtensionMessage({ type: 'SET_INSPECT_MODE', payload: { enabled: 'yes' } }).ok,
    ).toBe(false);
    expect(
      parseExtensionMessage({ type: 'COMPONENT_IDENTIFIED', payload: { component: { bad: true } } })
        .ok,
    ).toBe(false);
  });
});

describe('parseResultResponse', () => {
  it('validates typed success and error envelopes for ScanResult', () => {
    const validScan = {
      ok: true,
      data: {
        url: 'https://example.lightning.force.com',
        scannedAt: 1700000000000,
        truncated: false,
        components: [],
      },
    };
    expect(parseResultResponse(validScan, isScanResult)).toEqual(validScan);

    const validError = {
      ok: false,
      error: {
        code: 'CONTENT_UNAVAILABLE',
        message: 'Tab is not ready.',
      },
    };
    expect(parseResultResponse(validError, isScanResult)).toEqual(validError);
  });

  it('validates PageContext payloads', () => {
    const validContext = {
      ok: true,
      data: {
        tabUrl: 'https://myorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view',
        orgHost: 'myorg.lightning.force.com',
        apiHost: 'myorg.my.salesforce.com',
        apiVersion: '63.0',
        pageType: 'record',
        objectApiName: 'Account',
        recordId: '001000000000001AAA',
        recordType: {
          id: '012000000000001AAA',
          name: 'Enterprise Account',
          developerName: 'Enterprise_Account',
          isMaster: false,
        },
        layoutId: '00h000000000001AAA',
        layoutName: null,
        flexiPage: {
          status: 'candidates',
          name: null,
          candidates: [
            {
              id: '0M0000000000001AAA',
              developerName: 'Account_Record_Page',
              masterLabel: 'Account Record Page',
            },
          ],
          note: 'Unconfirmed candidates',
        },
      },
    };

    expect(parseResultResponse(validContext, isPageContext)).toEqual(validContext);
    expect(parseResultResponse({ ok: true, data: { orgHost: 'x' } }, isPageContext).ok).toBe(false);
  });

  it('validates CLEAR_CACHE AckResponse payloads', () => {
    expect(parseResultResponse({ ok: true, data: { ok: true } }, isAckData)).toEqual({
      ok: true,
      data: { ok: true },
    });
    expect(parseResultResponse({ ok: true, data: { ok: false } }, isAckData).ok).toBe(false);
  });

  it('rejects malformed envelopes or schema mismatches', () => {
    expect(parseResultResponse({ ok: true, data: { bad: true } }, isScanResult).ok).toBe(false);
    expect(parseResultResponse({ ok: false, error: { code: 'NOPE' } }, isScanResult).ok).toBe(
      false,
    );
    expect(parseResultResponse('invalid', isScanResult).ok).toBe(false);
  });
});
