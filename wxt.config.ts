import preact from '@preact/preset-vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  vite: () => ({
    plugins: [preact()],
  }),
  manifest: {
    name: 'SF Page Inspector',
    description:
      'Read-only Chrome extension that inspects Salesforce Lightning page components, record type, page layout, and FlexiPage.',
    permissions: ['cookies', 'sidePanel', 'storage', 'activeTab', 'scripting'],
    host_permissions: [
      'https://*.salesforce.com/*',
      'https://*.force.com/*',
      'https://*.my.salesforce.com/*',
      'https://*.lightning.force.com/*',
      'https://*.salesforce-setup.com/*',
      'https://*.sandbox.my.salesforce.com/*',
      'https://*.sandbox.lightning.force.com/*',
    ],
    action: {
      default_title: 'SF Page Inspector',
    },
  },
});
