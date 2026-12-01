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
