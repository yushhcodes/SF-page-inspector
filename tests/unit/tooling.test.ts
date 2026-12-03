import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  fetchFlexiPageCandidates,
  fetchLayoutName,
  parseEntityDefinitionIdResponse,
  parseFlexiPageCandidatesResponse,
  parseToolingLayoutResponse,
} from '@/lib/salesforce/tooling';

const LAYOUT_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-layout.json'), 'utf-8'),
);

const FLEXIPAGE_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-flexipage.json'), 'utf-8'),
);

const ENTITY_DEF_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-entity-definition.json'), 'utf-8'),
);

describe('parseToolingLayoutResponse', () => {
  it('parses Id, Name, and optional FullName from sanitized Tooling API Layout fixture', () => {
    expect(parseToolingLayoutResponse(LAYOUT_FIXTURE)).toEqual({
      ok: true,
      data: {
        id: '00h000000000001AAA',
        name: 'Account-Enterprise Account Layout',
        fullName: null,
      },
    });

    expect(
      parseToolingLayoutResponse({
        records: [
          {
            Id: '00h000000000002AAA',
            Name: 'Enterprise Layout',
            FullName: 'Account-Enterprise Layout',
          },
        ],
      }),
    ).toEqual({
      ok: true,
      data: {
        id: '00h000000000002AAA',
        name: 'Enterprise Layout',
        fullName: 'Account-Enterprise Layout',
      },
    });
  });

  it('returns NOT_FOUND when Tooling API returns zero layout records', () => {
    const result = parseToolingLayoutResponse({ size: 0, done: true, records: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_FOUND');
    }
  });

  it('rejects malformed Tooling API payloads', () => {
    expect(parseToolingLayoutResponse({}).ok).toBe(false);
    expect(parseToolingLayoutResponse({ records: [{ Id: '00h000000000001AAA' }] }).ok).toBe(false);
  });
});

describe('fetchLayoutName', () => {
  it('queries Tooling API Layout with GET and validates layoutId', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(LAYOUT_FIXTURE), { status: 200 }));

    const result = await fetchLayoutName({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      layoutId: '00h000000000001AAA',
      fetchFn: fetchMock,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        id: '00h000000000001AAA',
        name: 'Account-Enterprise Account Layout',
        fullName: null,
      },
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toContain('/services/data/v63.0/tooling/query?q=');
    expect(url).toContain('00h000000000001AAA');
    expect(url).toContain('FullName');
    expect(init?.method).toBe('GET');
  });

  it('falls back to querying Id and Name if FullName query returns 400', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ message: 'No such column FullName' }]), { status: 400 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(LAYOUT_FIXTURE), { status: 200 }));

    const result = await fetchLayoutName({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      layoutId: '00h000000000001AAA',
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).not.toContain('FullName');
    expect(result).toEqual({
      ok: true,
      data: {
        id: '00h000000000001AAA',
        name: 'Account-Enterprise Account Layout',
        fullName: null,
      },
    });
  });

  it('rejects invalid Salesforce Layout IDs before issuing any request', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await fetchLayoutName({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      layoutId: "invalid' OR '1'='1",
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });
});

describe('FlexiPage Tooling API helpers', () => {
  it('parses EntityDefinition DurableId and FlexiPage candidates from fixtures', () => {
    expect(parseEntityDefinitionIdResponse(ENTITY_DEF_FIXTURE)).toEqual({
      ok: true,
      data: '01I000000000001',
    });

    expect(parseFlexiPageCandidatesResponse(FLEXIPAGE_FIXTURE)).toEqual({
      ok: true,
      data: [
        {
          id: '0M0000000000001AAA',
          developerName: 'Account_Enterprise_Page',
          masterLabel: 'Account Enterprise Page',
        },
        {
          id: '0M0000000000002AAA',
          developerName: 'Account_Standard_Page',
          masterLabel: 'Account Standard Page',
        },
      ],
    });
  });

  it('queries FlexiPage directly for standard objects', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify(FLEXIPAGE_FIXTURE), { status: 200 }));

    const result = await fetchFlexiPageCandidates({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      objectApiName: 'Account',
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toContain("EntityDefinitionId%3D'Account'");
    expect(init?.method).toBe('GET');
  });

  it('resolves EntityDefinition DurableId first for custom objects', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify(ENTITY_DEF_FIXTURE), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(FLEXIPAGE_FIXTURE), { status: 200 }));

    const result = await fetchFlexiPageCandidates({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      objectApiName: 'Custom_Project__c',
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toContain('EntityDefinition');
    expect(fetchMock.mock.calls[1]?.[0]).toContain("EntityDefinitionId%3D'01I000000000001'");
  });

  it('rejects invalid objectApiName before sending network requests', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await fetchFlexiPageCandidates({
      apiHost: 'myorg.my.salesforce.com',
      sid: 'synthetic-sid',
      apiVersion: '63.0',
      objectApiName: "Account' OR '1'='1",
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });
});
