import type { LightningPageType, ParsedLightningUrl, Result } from '@/types';

export const SALESFORCE_MATCH_PATTERNS = [
  'https://*.salesforce.com/*',
  'https://*.force.com/*',
  'https://*.my.salesforce.com/*',
  'https://*.lightning.force.com/*',
  'https://*.salesforce-setup.com/*',
  'https://*.sandbox.my.salesforce.com/*',
  'https://*.sandbox.lightning.force.com/*',
] as const;

const ALLOWED_SALESFORCE_SUFFIXES = [
  '.salesforce.com',
  '.force.com',
  '.salesforce-setup.com',
] as const;

const ALLOWED_SALESFORCE_APEX_HOSTS = new Set<string>([
  'salesforce.com',
  'force.com',
  'salesforce-setup.com',
]);

const SALESFORCE_ID_PATTERN = /^[a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?$/;

/**
 * Validates whether a string matches a 15- or 18-character Salesforce record ID.
 */
export function isSalesforceId(value: string): boolean {
  return SALESFORCE_ID_PATTERN.test(value.trim());
}

/**
 * Returns true if the hostname belongs to an approved Salesforce domain.
 */
export function isSalesforceHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (normalized.length === 0) {
    return false;
  }

  if (ALLOWED_SALESFORCE_APEX_HOSTS.has(normalized)) {
    return true;
  }

  return ALLOWED_SALESFORCE_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

/**
 * Returns true if the URL is an HTTPS URL on an approved Salesforce domain.
 */
export function isSalesforceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    return isSalesforceHost(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Parses a Salesforce Lightning (or Setup/App Builder/Classic) URL into page type,
 * object API name, and record ID when present.
 */
export function parseLightningUrl(rawUrl: string): Result<ParsedLightningUrl> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      ok: false,
      error: {
        code: 'NOT_SALESFORCE_TAB',
        message: 'Invalid tab URL.',
      },
    };
  }

  if (parsed.protocol !== 'https:' || !isSalesforceHost(parsed.hostname)) {
    return {
      ok: false,
      error: {
        code: 'NOT_SALESFORCE_TAB',
        message: 'Current tab is not a Salesforce HTTPS page.',
      },
    };
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter((segment) => segment.length > 0);

  let pageType: LightningPageType = 'unknown';
  let objectApiName: string | null = null;
  let recordId: string | null = null;

  if (segments[0] === 'visualEditor' && segments[1] === 'appBuilder.app') {
    pageType = 'app_builder';
  } else if (segments[0] === 'lightning') {
    const section = segments[1];
    if (section === 'r') {
      // Formats:
      // /lightning/r/{ObjectApiName}/{RecordId}/view
      // /lightning/r/{RecordId}/view
      // /lightning/r/{ObjectApiName}/{RecordId}/related/{RelatedList}/view
      const third = segments[2];
      const fourth = segments[3];
      if (third !== undefined && isSalesforceId(third)) {
        pageType = 'record';
        recordId = third;
      } else if (third !== undefined && fourth !== undefined && isSalesforceId(fourth)) {
        pageType = 'record';
        objectApiName = decodeURIComponent(third);
        recordId = fourth;
      }
    } else if (section === 'o') {
      const third = segments[2];
      const fourth = segments[3];
      objectApiName = third !== undefined ? decodeURIComponent(third) : null;
      if (fourth === 'list') {
        pageType = 'list';
      } else if (fourth === 'home') {
        pageType = 'object_home';
      } else {
        pageType = 'object_home';
      }
    } else if (section === 'page') {
      const pageName = segments[2]?.toLowerCase();
      pageType = pageName === 'home' ? 'home' : 'app_page';
    } else if (section === 'n') {
      pageType = 'app_page';
    } else if (section === 'setup') {
      pageType = 'setup';
      if (
        segments[2] === 'ObjectManager' &&
        segments[3] !== undefined &&
        !isSalesforceId(segments[3])
      ) {
        objectApiName = decodeURIComponent(segments[3]);
      }
    }
  } else if (segments.length === 1 && segments[0] !== undefined && isSalesforceId(segments[0])) {
    pageType = 'record';
    recordId = segments[0];
  }

  return {
    ok: true,
    data: {
      url: parsed.href,
      host,
      pageType,
      objectApiName,
      recordId,
    },
  };
}
