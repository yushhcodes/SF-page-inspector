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
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    action: {
      default_title: 'SF Page Inspector',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
  },
});
