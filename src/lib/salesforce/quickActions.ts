import { isSalesforceHost } from '@/lib/url';
import type { ComponentCategory } from '@/types';

export type RetrieveMetadataType =
  'LightningComponentBundle' | 'AuraDefinitionBundle' | 'FlexiPage' | 'Layout';

export type RetrieveTarget =
  | {
      kind: 'component';
      category: ComponentCategory;
      namespace: string;
      name: string;
      rawTag: string;
    }
  | {
      kind: 'layout';
      objectApiName: string | null;
      layoutName: string;
      layoutFullName?: string | null;
    }
  | {
      kind: 'flexipage';
      developerName: string;
    };

export type RetrieveCommandResult =
  | {
      supported: true;
      metadataType: RetrieveMetadataType;
      memberName: string;
      command: string;
    }
  | {
      supported: false;
      reason: string;
    };

const STANDARD_AURA_PREFIXES = [
  'force',
  'ui',
  'one',
  'flexipage',
  'lightning',
  'aura',
  'runtime_',
  'ltng',
  'clients',
  'laf',
  'nav',
] as const;

function formatRetrieveCommand(metadataType: RetrieveMetadataType, memberName: string): string {
  const spec = `${metadataType}:${memberName}`;
  if (/^[A-Za-z0-9_.:-]+$/.test(spec)) {
    return `sf project retrieve start --metadata ${spec}`;
  }
  const escaped = spec.replace(/"/g, '\\"');
  return `sf project retrieve start --metadata "${escaped}"`;
}

function extractCustomAuraBundleName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.startsWith('aura:') || trimmed === 'auraComponent') {
    return null;
  }

  const lower = trimmed.toLowerCase();
  if (STANDARD_AURA_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return null;
  }

  if (trimmed.startsWith('c:')) {
    const bundle = trimmed.slice(2).trim();
    return /^[A-Za-z][A-Za-z0-9_]*$/.test(bundle) ? bundle : null;
  }

  // Lightning renders custom c:MyAuraCmp as data-aura-class="cMyAuraCmp".
  if (/^c[A-Z][A-Za-z0-9_]*$/.test(trimmed)) {
    return trimmed.slice(1);
  }

  return null;
}

/**
 * Builds a `sf project retrieve start --metadata ...` CLI command for retrievable org metadata,
 * or returns `{ supported: false, reason }` for managed package and standard Salesforce items.
 */
export function buildRetrieveCommand(target: RetrieveTarget): RetrieveCommandResult {
  if (target.kind === 'flexipage') {
    const memberName = target.developerName.trim();
    if (memberName.length === 0) {
      return {
        supported: false,
        reason: 'FlexiPage API name is unavailable.',
      };
    }
    return {
      supported: true,
      metadataType: 'FlexiPage',
      memberName,
      command: formatRetrieveCommand('FlexiPage', memberName),
    };
  }

  if (target.kind === 'layout') {
    const fullName = target.layoutFullName?.trim() ?? '';
    const layoutName = target.layoutName.trim();
    const objectName = target.objectApiName?.trim() ?? '';

    let memberName = '';
    if (fullName.length > 0) {
      memberName = fullName;
    } else if (layoutName.length > 0) {
      if (objectName.length > 0 && !layoutName.startsWith(`${objectName}-`)) {
        memberName = `${objectName}-${layoutName}`;
      } else {
        memberName = layoutName;
      }
    }

    if (memberName.length === 0) {
      return {
        supported: false,
        reason: 'Page Layout name is unavailable.',
      };
    }

    return {
      supported: true,
      metadataType: 'Layout',
      memberName,
      command: formatRetrieveCommand('Layout', memberName),
    };
  }

  if (target.category === 'custom_lwc') {
    const memberName = target.name.trim();
    if (memberName.length === 0) {
      return {
        supported: false,
        reason: 'LWC bundle name is unavailable.',
      };
    }
    return {
      supported: true,
      metadataType: 'LightningComponentBundle',
      memberName,
      command: formatRetrieveCommand('LightningComponentBundle', memberName),
    };
  }

  if (target.category === 'aura') {
    const bundleName = extractCustomAuraBundleName(target.name);
    if (bundleName === null) {
      return {
        supported: false,
        reason:
          'Standard Salesforce, managed package, or unnamed Aura components cannot be retrieved.',
      };
    }
    return {
      supported: true,
      metadataType: 'AuraDefinitionBundle',
      memberName: bundleName,
      command: formatRetrieveCommand('AuraDefinitionBundle', bundleName),
    };
  }

  if (target.category === 'managed_package') {
    return {
      supported: false,
      reason: 'Managed package components cannot be retrieved with sf project retrieve.',
    };
  }

  if (target.category === 'base_lwc' || target.category === 'platform') {
    return {
      supported: false,
      reason: 'Standard Salesforce components cannot be retrieved with sf project retrieve.',
    };
  }

  return {
    supported: false,
    reason: 'This element cannot be retrieved as custom Salesforce metadata.',
  };
}

function normalizeSetupOrigin(orgHost: string | null | undefined): string | null {
  if (orgHost === null || orgHost === undefined) {
    return null;
  }
  const trimmed = orgHost.trim().toLowerCase();
  if (!isSalesforceHost(trimmed)) {
    return null;
  }
  return `https://${trimmed}`;
}

function resolveObjectManagerSlug(
  objectApiName: string | null | undefined,
  entityDefinitionId?: string | null,
): string | null {
  if (objectApiName === null || objectApiName === undefined) {
    return null;
  }
  const trimmed = objectApiName.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.includes('__')) {
    const durable = entityDefinitionId?.trim() ?? '';
    return durable.length > 0 ? durable : null;
  }
  return trimmed;
}

/**
 * Builds the verified Object Manager Setup URL for an object, or null if unavailable/unverified.
 */
export function buildObjectManagerSetupUrl(
  orgHost: string | null | undefined,
  objectApiName: string | null | undefined,
  entityDefinitionId?: string | null,
): string | null {
  const origin = normalizeSetupOrigin(orgHost);
  const slug = resolveObjectManagerSlug(objectApiName, entityDefinitionId);
  if (origin === null || slug === null) {
    return null;
  }
  return `${origin}/lightning/setup/ObjectManager/${encodeURIComponent(slug)}/view`;
}

/**
 * Builds the verified Object Manager Page Layouts Setup URL, or null if unavailable/unverified.
 */
export function buildLayoutSetupUrl(
  orgHost: string | null | undefined,
  objectApiName: string | null | undefined,
  entityDefinitionId?: string | null,
): string | null {
  const origin = normalizeSetupOrigin(orgHost);
  const slug = resolveObjectManagerSlug(objectApiName, entityDefinitionId);
  if (origin === null || slug === null) {
    return null;
  }
  return `${origin}/lightning/setup/ObjectManager/${encodeURIComponent(slug)}/PageLayouts/view`;
}

/**
 * Builds the verified Setup Lightning Pages (FlexiPageList) URL.
 */
export function buildFlexiPageListSetupUrl(orgHost: string | null | undefined): string | null {
  const origin = normalizeSetupOrigin(orgHost);
  if (origin === null) {
    return null;
  }
  return `${origin}/lightning/setup/FlexiPageList/home`;
}

/**
 * Builds the verified Setup Lightning Components list URL for custom LWCs; returns null for other categories.
 */
export function buildComponentSetupUrl(
  orgHost: string | null | undefined,
  category: ComponentCategory,
): string | null {
  if (category !== 'custom_lwc') {
    return null;
  }
  const origin = normalizeSetupOrigin(orgHost);
  if (origin === null) {
    return null;
  }
  return `${origin}/lightning/setup/LightningComponentBundles/home`;
}
