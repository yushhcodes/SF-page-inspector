import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect, test, type BrowserContext } from '@playwright/test';

const EXTENSION_PATH = resolve(import.meta.dirname, '../../.output/chrome-mv3');

async function launchExtensionContext(): Promise<{
  context: BrowserContext;
  userDataDir: string;
}> {
  const userDataDir = mkdtempSync(join(tmpdir(), 'sfpi-e2e-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    args: [
      '--no-sandbox',
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
    ],
  });
  return { context, userDataDir };
}

const RECORD_UI_ACCOUNT: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/record-ui-account.json'), 'utf-8'),
);
const VERSIONS_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/services-data-versions.json'), 'utf-8'),
);
const LAYOUT_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-layout.json'), 'utf-8'),
);
const FLEXIPAGE_FIXTURE: unknown = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/tooling-flexipage.json'), 'utf-8'),
);
const LIGHTNING_HTML = readFileSync(
  resolve(import.meta.dirname, '../fixtures/lightning-record-page.html'),
  'utf-8',
);

test.describe('SF Page Inspector unpacked MV3 extension', () => {
  test('renders floating Shadow DOM overlay above Salesforce without shrinking viewport, highlights components, and never leaks sid', async () => {
    const { context, userDataDir } = await launchExtensionContext();
    const secretSid = 'SYNTHETIC_E2E_HTTPONLY_SID_DO_NOT_LEAK';

    try {
      const serviceWorker =
        context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
      const extensionId = new URL(serviceWorker.url()).host;
      expect(extensionId.length).toBeGreaterThan(10);

      // 1. Non-Salesforce tab: toolbar action disabled & no overlay injected
      await context.route('https://example.org/**', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<html><body><h1>Example</h1></body></html>',
        });
      });

      const nonSfPage = await context.newPage();
      await nonSfPage.goto('https://example.org/');

      await expect
        .poll(async () => {
          return serviceWorker.evaluate(async () => {
            const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
            const tabId = tabs[0]?.id;
            return typeof tabId === 'number' ? chrome.action.isEnabled(tabId) : null;
          });
        })
        .toBe(false);

      await expect(nonSfPage.locator('[data-sfpi-ui="true"]')).toHaveCount(0);

      // Standalone sidepanel fallback still handles non-Salesforce tabs cleanly
      const sidePanelTab = await context.newPage();
      await sidePanelTab.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await expect(sidePanelTab.getByRole('heading', { name: 'SF Page Inspector' })).toBeVisible();
      await expect(
        sidePanelTab.getByText('Open a Salesforce Lightning page to inspect its anatomy.'),
      ).toBeVisible();
      await sidePanelTab.close();
      await nonSfPage.close();

      // 2. Salesforce Lightning tab + mocked *.my.salesforce.com endpoints
      await context.addCookies([
        {
          name: 'sid',
          value: secretSid,
          domain: 'mockorg.my.salesforce.com',
          path: '/',
          httpOnly: true,
          secure: true,
        },
      ]);

      await context.route('https://mockorg.lightning.force.com/**', async (route) => {
        const html = `<!doctype html><html><body>${LIGHTNING_HTML}<script>
          const host = document.createElement('c-shadow-host');
          host.style.display = 'block';
          const sr = host.attachShadow({ mode: 'open' });
          const inner = document.createElement('c-shadow-inner-widget');
          inner.style.display = 'block';
          inner.style.width = '200px';
          inner.style.height = '40px';
          const innerSr = inner.attachShadow({ mode: 'open' });
          const innerCard = document.createElement('lightning-card');
          innerCard.style.display = 'block';
          innerCard.style.width = '200px';
          innerCard.style.height = '40px';
          innerCard.textContent = 'Shadow Widget';
          innerSr.appendChild(innerCard);
          sr.appendChild(inner);
          document.body.appendChild(host);
        </script></body></html>`;
        await route.fulfill({ status: 200, contentType: 'text/html', body: html });
      });

      await context.route('https://mockorg.my.salesforce.com/services/data/**', async (route) => {
        const url = route.request().url();
        expect(route.request().method()).toBe('GET');

        if (url.endsWith('/services/data/')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(VERSIONS_FIXTURE),
          });
          return;
        }
        if (url.includes('/ui-api/record-ui/001000000000001AAA')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(RECORD_UI_ACCOUNT),
          });
          return;
        }
        if (url.includes('FROM%20Layout')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(LAYOUT_FIXTURE),
          });
          return;
        }
        if (url.includes('FROM%20FlexiPage')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(FLEXIPAGE_FIXTURE),
          });
          return;
        }
        await route.fulfill({ status: 404, body: '{}' });
      });

      const sfPage = await context.newPage();
      await sfPage.setViewportSize({ width: 1280, height: 800 });
      const targetUrl =
        'https://mockorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view';
      await sfPage.goto(targetUrl);
      await sfPage.waitForSelector('c-shadow-host');

      await expect
        .poll(async () => {
          return serviceWorker.evaluate(async () => {
            const tabs = await chrome.tabs.query({ url: 'https://mockorg.lightning.force.com/*' });
            const tabId = tabs[0]?.id;
            return typeof tabId === 'number' ? chrome.action.isEnabled(tabId) : null;
          });
        })
        .toBe(true);

      const widthBeforeOverlay = await sfPage.evaluate(() => document.documentElement.clientWidth);

      // 3. Toggle floating overlay one layer above Salesforce page
      await serviceWorker.evaluate(async () => {
        const tabs = await chrome.tabs.query({ url: 'https://mockorg.lightning.force.com/*' });
        const tabId = tabs[0]?.id;
        if (typeof tabId !== 'number') {
          throw new Error('Missing Salesforce tab');
        }
        await chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_OVERLAY' });
      });

      const overlayHost = sfPage.locator('sfpi-inspector-host[data-sfpi-ui="true"]');
      await expect(overlayHost).toBeAttached();

      const overlayDialog = sfPage.getByRole('dialog', { name: 'SF Page Inspector' });
      await expect(overlayDialog).toBeVisible();
      await expect(overlayDialog.getByRole('heading', { name: 'SF Page Inspector' })).toBeVisible();

      // Screen size must NOT be reduced when the overlay opens
      const widthWithOverlay = await sfPage.evaluate(() => document.documentElement.clientWidth);
      expect(widthWithOverlay).toBe(widthBeforeOverlay);

      // Overlay floats with fixed positioning one layer up
      const overlayCss = await overlayDialog.evaluate((el) => {
        const style = getComputedStyle(el);
        return { position: style.position, zIndex: style.zIndex };
      });
      expect(overlayCss.position).toBe('fixed');
      expect(Number(overlayCss.zIndex)).toBe(2147483646);

      // Resolved Salesforce context + shadow DOM components appear cleanly
      await expect(overlayDialog.getByText('Account', { exact: true })).toBeVisible();
      await expect(overlayDialog.getByText('Enterprise Account', { exact: true })).toBeVisible();
      await expect(overlayDialog.getByText('controls fields & related lists')).toBeVisible();
      await expect(overlayDialog.getByText('controls components')).toBeVisible();
      await expect(overlayDialog.getByText('Possible match', { exact: true })).toBeVisible();
      await expect(
        overlayDialog.getByText('Account-Enterprise Account Layout', { exact: true }),
      ).toBeVisible();
      await expect(
        overlayDialog.getByText('Account Enterprise Page', { exact: true }),
      ).toBeVisible();

      // 3b. Metadata copy buttons with "Copied" feedback (metadata only, never sid or field values)
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      const copyObjectBtn = overlayDialog.getByRole('button', {
        name: 'Copy object API name Account',
      });
      await copyObjectBtn.click();
      await expect(copyObjectBtn).toContainText('Copied');
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe('Account');

      await overlayDialog
        .getByRole('button', { name: 'Copy layout name Account-Enterprise Account Layout' })
        .click();
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe(
        'Account-Enterprise Account Layout',
      );

      await overlayDialog
        .getByRole('button', { name: 'Copy FlexiPage API name Account_Enterprise_Page' })
        .click();
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe(
        'Account_Enterprise_Page',
      );

      await expect(
        overlayDialog.getByRole('button', { name: 'Copy record type name Enterprise Account' }),
      ).toBeVisible();
      await expect(
        overlayDialog.getByRole('button', {
          name: 'Copy record type developer name Enterprise_Account',
        }),
      ).toBeVisible();
      await expect(
        overlayDialog.getByRole('button', { name: 'Copy Record ID 001000000000001AAA' }),
      ).toBeVisible();

      // 3c. Verified Setup links & Layout/FlexiPage retrieve commands
      await expect(
        overlayDialog.getByRole('link', { name: 'Open Account in Setup' }),
      ).toHaveAttribute(
        'href',
        'https://mockorg.lightning.force.com/lightning/setup/ObjectManager/Account/view',
      );
      await expect(
        overlayDialog.getByRole('link', { name: 'Open Page Layouts in Setup' }),
      ).toHaveAttribute(
        'href',
        'https://mockorg.lightning.force.com/lightning/setup/ObjectManager/Account/PageLayouts/view',
      );
      await expect(
        overlayDialog.getByRole('link', { name: 'Open Lightning Pages in Setup' }),
      ).toHaveAttribute(
        'href',
        'https://mockorg.lightning.force.com/lightning/setup/FlexiPageList/home',
      );

      await overlayDialog
        .getByRole('button', {
          name: 'Copy retrieve command for layout Account-Enterprise Account Layout',
        })
        .click();
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe(
        'sf project retrieve start --metadata "Layout:Account-Enterprise Account Layout"',
      );

      await overlayDialog
        .getByRole('button', {
          name: 'Copy retrieve command for FlexiPage Account_Enterprise_Page',
        })
        .click();
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe(
        'sf project retrieve start --metadata FlexiPage:Account_Enterprise_Page',
      );
      await expect(overlayDialog.getByText('shadowInnerWidget')).toBeVisible();
      await expect(overlayDialog.getByText('accountHealthBanner')).toBeVisible();

      // Our own overlay custom element must NEVER pollute scanned components
      await expect(overlayDialog.getByText('sfpi-inspector-host')).toHaveCount(0);

      // Secrets and record field values must never appear in overlay text
      const overlayText = await overlayDialog.innerText();
      expect(overlayText).not.toContain(secretSid);
      expect(overlayText).not.toContain('Synthetic Sample Account');

      // 4. Hovering a component row highlights it on the Salesforce page underneath
      await overlayDialog.getByText('accountHealthBanner').hover();
      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toBeVisible();

      // 4b. Inspect mode: hover/click inside Shadow DOM identifies component & shows detail card, Esc cleans up
      const inspectBtn = overlayDialog.getByRole('button', { name: 'Inspect page component' });
      await inspectBtn.click();
      await expect(inspectBtn).toHaveAttribute('aria-pressed', 'true');

      const shadowWidget = sfPage.locator('c-shadow-inner-widget');
      await shadowWidget.hover();
      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toContainText('shadowInnerWidget');

      await shadowWidget.click();
      const detailCard = overlayDialog.getByRole('region', { name: 'Selected component details' });
      await expect(detailCard).toBeVisible();
      await expect(detailCard).toContainText('shadowInnerWidget');
      await expect(detailCard).toContainText('<c-shadow-inner-widget>');
      await expect(detailCard).toContainText('Custom LWC');
      await expect(detailCard).toContainText('1 time');

      await detailCard
        .getByRole('button', { name: 'Copy retrieve command for shadowInnerWidget' })
        .click();
      expect(await sfPage.evaluate(() => navigator.clipboard.readText())).toBe(
        'sf project retrieve start --metadata LightningComponentBundle:shadowInnerWidget',
      );
      await expect(
        detailCard.getByRole('link', { name: 'Open Lightning Components in Setup' }),
      ).toHaveAttribute(
        'href',
        'https://mockorg.lightning.force.com/lightning/setup/LightningComponentBundles/home',
      );

      await sfPage.keyboard.press('Escape');
      await expect(inspectBtn).toHaveAttribute('aria-pressed', 'false');
      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toHaveCount(0);

      // Managed package component disables retrieve command with explanatory tooltip
      await overlayDialog.getByText('acme/timelineWidget').click();
      const disabledRetrieveBtn = detailCard.getByRole('button', {
        name: /Copy retrieve command unavailable:/,
      });
      await expect(disabledRetrieveBtn).toBeDisabled();

      // 5. Light / Dark mode toggle beside Rescan page
      const rescanBtn = overlayDialog.getByRole('button', { name: 'Rescan page' });
      const themeBtn = overlayDialog.getByRole('button', { name: /Switch to (dark|light) mode/ });
      await expect(rescanBtn).toBeVisible();
      await expect(themeBtn).toBeVisible();

      const initialTheme = await overlayDialog.getAttribute('data-theme');
      const expectedNextTheme = initialTheme === 'dark' ? 'light' : 'dark';
      await themeBtn.click();
      await expect(overlayDialog).toHaveAttribute('data-theme', expectedNextTheme);

      await expect
        .poll(async () => {
          const stored = await serviceWorker.evaluate(async () =>
            chrome.storage.local.get('sfpi:settings:theme'),
          );
          return stored['sfpi:settings:theme'];
        })
        .toBe(expectedNextTheme);

      // 6. Minimize to corner pill and expand back
      await overlayDialog.getByRole('button', { name: 'Minimize inspector' }).click();
      await expect(overlayDialog).toBeHidden();
      const expandPill = sfPage.getByRole('button', { name: 'Expand SF Page Inspector' });
      await expect(expandPill).toBeVisible();
      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toHaveCount(0);

      await expandPill.click();
      await expect(overlayDialog).toBeVisible();

      // 7. Storage security check & clear cache button (preserves theme setting)
      const storageDump = await serviceWorker.evaluate(async () => chrome.storage.local.get(null));
      const storageJson = JSON.stringify(storageDump);
      expect(storageJson).toContain('Account-Enterprise Account Layout');
      expect(storageJson).not.toContain(secretSid);
      expect(storageJson).not.toContain('Synthetic Sample Account');

      await overlayDialog.getByRole('button', { name: 'Clear cached layout metadata' }).click();
      await expect
        .poll(async () => serviceWorker.evaluate(async () => chrome.storage.local.get(null)))
        .toEqual({ 'sfpi:settings:theme': expectedNextTheme });

      // 8. Close overlay cleanly
      await overlayDialog.getByRole('button', { name: 'Close inspector' }).click();
      await expect(overlayHost).toHaveCount(0);

      // 8b. When overlay and side panel are closed, DOM mutations do not push COMPONENTS_UPDATED
      await serviceWorker.evaluate(() => {
        const globalObj = globalThis as { __sfpiUpdateCount?: number };
        globalObj.__sfpiUpdateCount = 0;
        chrome.runtime.onMessage.addListener((msg: { type?: string }) => {
          if (msg.type === 'COMPONENTS_UPDATED') {
            globalObj.__sfpiUpdateCount = (globalObj.__sfpiUpdateCount ?? 0) + 1;
          }
        });
      });

      await sfPage.evaluate(() => {
        const el = document.createElement('c-idle-mutation-test');
        document.body.appendChild(el);
      });
      await sfPage.waitForTimeout(700);
      const idleUpdates = await serviceWorker.evaluate(
        () => (globalThis as { __sfpiUpdateCount?: number }).__sfpiUpdateCount ?? 0,
      );
      expect(idleUpdates).toBe(0);

      // 8c. Side panel connects sfpi-panel port and receives live updates while open
      const panelPage = await context.newPage();
      await panelPage.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await sfPage.bringToFront();
      await expect(panelPage.getByText('idleMutationTest')).toBeVisible({ timeout: 5000 });

      await sfPage.evaluate(() => {
        const el = document.createElement('c-live-panel-widget');
        document.body.appendChild(el);
      });
      await expect(panelPage.getByText('livePanelWidget')).toBeVisible({ timeout: 5000 });
      await panelPage.close();
    } finally {
      await context.close();
      rmSync(userDataDir, { recursive: true, force: true });
    }
  });

  test('live Salesforce Developer Edition smoke test (when env credentials provided)', async () => {
    const loginUrl = process.env.SF_LOGIN_URL;
    const username = process.env.SF_USERNAME;
    const password = process.env.SF_PASSWORD;

    test.skip(
      !loginUrl || !username || !password,
      'Set SF_LOGIN_URL, SF_USERNAME, and SF_PASSWORD to run live org E2E tests.',
    );

    const { context, userDataDir } = await launchExtensionContext();
    try {
      const page = await context.newPage();
      await page.goto(loginUrl ?? 'https://login.salesforce.com');
      await page.fill('#username', username ?? '');
      await page.fill('#password', password ?? '');
      await page.click('#Login');
      await page.waitForURL(/lightning\.force\.com/, { timeout: 25_000 });
    } finally {
      await context.close();
      rmSync(userDataDir, { recursive: true, force: true });
    }
  });
});
