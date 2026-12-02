import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fetchRecordContext, parseRecordUiResponse } from '@/lib/salesforce/uiApi';

const ACCOUNT_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/record-ui-account.json'), 'utf-8'),
);

const MASTER_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/record-ui-master.json'), 'utf-8'),
);

describe('parseRecordUiResponse', () => {
  it('extracts object, record type, and layoutId from Account fixture without keeping field values', () => {
    const result = parseRecordUiResponse(ACCOUNT_FIXTURE, '001000000000001AAA');
    expect(result).toEqual({
      ok: true,
      data: {
        objectApiName: 'Account',
        recordId: '001000000000001AAA',
        recordType: {
          id: '012000000000001AAA',
          name: 'Enterprise Account',
          developerName: 'Enterprise_Account',
          isMaster: false,
        },
        layoutId: '00h000000000001AAA',
      },
    });
    expect(JSON.stringify(result)).not.toContain('Synthetic Sample Account');
  });

  it('matches 15-character record IDs against 18-character UI API record keys', () => {
    const result = parseRecordUiResponse(ACCOUNT_FIXTURE, '001000000000001');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.recordId).toBe('001000000000001AAA');
      expect(result.data.recordType.name).toBe('Enterprise Account');
    }
  });

  it('extracts Master record type on a custom object fixture', () => {
    const result = parseRecordUiResponse(MASTER_FIXTURE, 'a00000000000001AAA');
    expect(result).toEqual({
      ok: true,
      data: {
        objectApiName: 'Custom_Project__c',
        recordId: 'a00000000000001AAA',
        recordType: {
          id: '012000000000000AAA',
          name: 'Master',
          developerName: null,
          isMaster: true,
        },
        layoutId: '00h000000000002AAA',
      },
    });
  });

  it('distinguishes layoutIds for two different record types on the same object', () => {
    const dualRtPayload = {
      layouts: {
        Account: {
          '012000000000001AAA': { Full: { View: { id: '00h000000000001AAA' } } },
          '012000000000002AAA': { Full: { View: { id: '00h000000000099AAA' } } },
        },
      },
      objectInfos: {
        Account: {
          apiName: 'Account',
          recordTypeInfos: {
            '012000000000001AAA': {
              name: 'Enterprise',
              developerName: 'Enterprise',
              master: false,
            },
            '012000000000002AAA': { name: 'Partner', developerName: 'Partner', master: false },
          },
        },
      },
      records: {
        '001000000000001AAA': {
          apiName: 'Account',
          id: '001000000000001AAA',
          recordTypeId: '012000000000001AAA',
        },
        '001000000000002AAA': {
          apiName: 'Account',
          id: '001000000000002AAA',
          recordTypeId: '012000000000002AAA',
        },
      },
    };

    const first = parseRecordUiResponse(dualRtPayload, '001000000000001AAA');
    const second = parseRecordUiResponse(dualRtPayload, '001000000000002AAA');
    expect(first.ok && first.data.layoutId).toBe('00h000000000001AAA');
    expect(second.ok && second.data.layoutId).toBe('00h000000000099AAA');
  });

  it('returns NOT_FOUND when target record is absent from payload', () => {
    const result = parseRecordUiResponse(ACCOUNT_FIXTURE, '001000000000999AAA');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_FOUND');
    }
  });
});

describe('fetchRecordContext', () => {
  it('calls UI API record-ui endpoint with GET and parses response', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(ACCOUNT_FIXTURE), { status: 200 }));

    const result = await fetchRecordContext({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      recordId: '001000000000001AAA',
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(
      'https://myorg.my.salesforce.com/services/data/v63.0/ui-api/record-ui/001000000000001AAA',
    );
    expect(init?.method).toBe('GET');
  });
});
