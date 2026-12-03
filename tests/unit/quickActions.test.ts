import { describe, expect, it } from 'vitest';
import {
  buildComponentSetupUrl,
  buildFlexiPageListSetupUrl,
  buildLayoutSetupUrl,
  buildObjectManagerSetupUrl,
  buildRetrieveCommand,
} from '@/lib/salesforce/quickActions';

describe('buildRetrieveCommand', () => {
  it('builds LightningComponentBundle command for custom LWC', () => {
    expect(
      buildRetrieveCommand({
        kind: 'component',
        category: 'custom_lwc',
        namespace: 'c',
        name: 'accountHealthBanner',
        rawTag: 'c-account-health-banner',
      }),
    ).toEqual({
      supported: true,
      metadataType: 'LightningComponentBundle',
      memberName: 'accountHealthBanner',
      command: 'sf project retrieve start --metadata LightningComponentBundle:accountHealthBanner',
    });
  });

  it('builds AuraDefinitionBundle command for custom org Aura components', () => {
    expect(
      buildRetrieveCommand({
        kind: 'component',
        category: 'aura',
        namespace: 'aura',
        name: 'cLegacyWidget',
        rawTag: 'cLegacyWidget',
      }),
    ).toEqual({
      supported: true,
      metadataType: 'AuraDefinitionBundle',
      memberName: 'LegacyWidget',
      command: 'sf project retrieve start --metadata AuraDefinitionBundle:LegacyWidget',
    });

    expect(
      buildRetrieveCommand({
        kind: 'component',
        category: 'aura',
        namespace: 'aura',
        name: 'c:RecordBanner',
        rawTag: 'c:RecordBanner',
      }),
    ).toEqual({
      supported: true,
      metadataType: 'AuraDefinitionBundle',
      memberName: 'RecordBanner',
      command: 'sf project retrieve start --metadata AuraDefinitionBundle:RecordBanner',
    });
  });

  it('disables retrieve with a clear reason for managed, standard, and anonymous Aura components', () => {
    const managed = buildRetrieveCommand({
      kind: 'component',
      category: 'managed_package',
      namespace: 'acme',
      name: 'timelineWidget',
      rawTag: 'acme-timeline-widget',
    });
    expect(managed.supported).toBe(false);

    const baseLwc = buildRetrieveCommand({
      kind: 'component',
      category: 'base_lwc',
      namespace: 'lightning',
      name: 'button',
      rawTag: 'lightning-button',
    });
    expect(baseLwc.supported).toBe(false);

    const platform = buildRetrieveCommand({
      kind: 'component',
      category: 'platform',
      namespace: 'force',
      name: 'highlights2',
      rawTag: 'force-highlights2',
    });
    expect(platform.supported).toBe(false);

    const standardAura = buildRetrieveCommand({
      kind: 'component',
      category: 'aura',
      namespace: 'aura',
      name: 'forceChatterFeed',
      rawTag: 'forceChatterFeed',
    });
    expect(standardAura.supported).toBe(false);

    const anonAura = buildRetrieveCommand({
      kind: 'component',
      category: 'aura',
      namespace: 'aura',
      name: 'aura:42:0',
      rawTag: 'aura-component',
    });
    expect(anonAura.supported).toBe(false);
  });

  it('builds FlexiPage retrieve command', () => {
    expect(
      buildRetrieveCommand({
        kind: 'flexipage',
        developerName: 'Account_Enterprise_Page',
      }),
    ).toEqual({
      supported: true,
      metadataType: 'FlexiPage',
      memberName: 'Account_Enterprise_Page',
      command: 'sf project retrieve start --metadata FlexiPage:Account_Enterprise_Page',
    });
  });

  it('builds Layout retrieve command using FullName or Object-LayoutName without double prefixing', () => {
    expect(
      buildRetrieveCommand({
        kind: 'layout',
        objectApiName: 'Account',
        layoutName: 'Enterprise Account Layout',
        layoutFullName: 'Account-Enterprise Account Layout',
      }),
    ).toEqual({
      supported: true,
      metadataType: 'Layout',
      memberName: 'Account-Enterprise Account Layout',
      command: 'sf project retrieve start --metadata "Layout:Account-Enterprise Account Layout"',
    });

    expect(
      buildRetrieveCommand({
        kind: 'layout',
        objectApiName: 'Account',
        layoutName: 'Account Layout',
        layoutFullName: null,
      }),
    ).toEqual({
      supported: true,
      metadataType: 'Layout',
      memberName: 'Account-Account Layout',
      command: 'sf project retrieve start --metadata "Layout:Account-Account Layout"',
    });

    expect(
      buildRetrieveCommand({
        kind: 'layout',
        objectApiName: 'Account',
        layoutName: 'Account-Enterprise Account Layout',
        layoutFullName: null,
      }),
    ).toEqual({
      supported: true,
      metadataType: 'Layout',
      memberName: 'Account-Enterprise Account Layout',
      command: 'sf project retrieve start --metadata "Layout:Account-Enterprise Account Layout"',
    });
  });
});

describe('Salesforce Setup URL builders', () => {
  it('builds verified Setup URLs for standard objects and custom objects with EntityDefinition DurableId', () => {
    expect(buildObjectManagerSetupUrl('mockorg.lightning.force.com', 'Account')).toBe(
      'https://mockorg.lightning.force.com/lightning/setup/ObjectManager/Account/view',
    );
    expect(buildLayoutSetupUrl('mockorg.lightning.force.com', 'Account')).toBe(
      'https://mockorg.lightning.force.com/lightning/setup/ObjectManager/Account/PageLayouts/view',
    );
    expect(
      buildLayoutSetupUrl('mockorg.lightning.force.com', 'Custom_Project__c', '01I000000000001'),
    ).toBe(
      'https://mockorg.lightning.force.com/lightning/setup/ObjectManager/01I000000000001/PageLayouts/view',
    );
    expect(buildFlexiPageListSetupUrl('mockorg.lightning.force.com')).toBe(
      'https://mockorg.lightning.force.com/lightning/setup/FlexiPageList/home',
    );
    expect(buildComponentSetupUrl('mockorg.lightning.force.com', 'custom_lwc')).toBe(
      'https://mockorg.lightning.force.com/lightning/setup/LightningComponentBundles/home',
    );
  });

  it('omits unverified or unsafe URLs cleanly by returning null', () => {
    expect(buildObjectManagerSetupUrl('evil.example.com', 'Account')).toBeNull();
    expect(buildLayoutSetupUrl('mockorg.lightning.force.com', 'Custom_Project__c')).toBeNull();
    expect(buildComponentSetupUrl('mockorg.lightning.force.com', 'managed_package')).toBeNull();
    expect(buildComponentSetupUrl('mockorg.lightning.force.com', 'base_lwc')).toBeNull();
    expect(buildComponentSetupUrl('mockorg.lightning.force.com', 'aura')).toBeNull();
  });
});
