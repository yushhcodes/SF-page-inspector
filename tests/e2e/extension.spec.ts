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
  test('gates sidePanel to Salesforce domains, scans shadow DOM, highlights, resolves context via background, and never leaks sid', async () => {
    const { context, userDataDir } = await launchExtensionContext();
    const secretSid = 'SYNTHETIC_E2E_HTTPONLY_SID_DO_NOT_LEAK';

    try {
      const serviceWorker =
        context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
      const extensionId = new URL(serviceWorker.url()).host;
      expect(extensionId.length).toBeGreaterThan(10);

      // 1. Non-Salesforce tab: sidePanel disabled & UI shows safe empty state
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
          const opts = await serviceWorker.evaluate(async () => {
            const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
            const tabId = tabs[0]?.id;
            return typeof tabId === 'number' ? chrome.sidePanel.getOptions({ tabId }) : null;
          });
          return opts?.enabled;
        })
        .toBe(false);

      const sidePanelTab = await context.newPage();
      await sidePanelTab.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await expect(sidePanelTab.getByRole('heading', { name: 'SF Page Inspector' })).toBeVisible();
      await expect(
        sidePanelTab.getByText('Open a Salesforce Lightning page to inspect its anatomy.'),
      ).toBeVisible();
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
          inner.textContent = 'Shadow Widget';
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
      const targetUrl =
        'https://mockorg.lightning.force.com/lightning/r/Account/001000000000001AAA/view';
      await sfPage.goto(targetUrl);
      await sfPage.waitForSelector('c-shadow-host');

      await expect
        .poll(async () => {
          const opts = await serviceWorker.evaluate(async () => {
            const tabs = await chrome.tabs.query({ url: 'https://mockorg.lightning.force.com/*' });
            const tabId = tabs[0]?.id;
            return typeof tabId === 'number' ? chrome.sidePanel.getOptions({ tabId }) : null;
          });
          return opts?.enabled;
        })
        .toBe(true);

      // 3. Content script DOM scan + non-destructive highlight overlay
      const scanOutcome = await serviceWorker.evaluate(async () => {
        const tabs = await chrome.tabs.query({ url: 'https://mockorg.lightning.force.com/*' });
        const tabId = tabs[0]?.id;
        if (typeof tabId !== 'number') {
          return { ok: false, error: 'Missing Salesforce tab' };
        }
        const scanResp: unknown = await chrome.tabs.sendMessage(tabId, { type: 'GET_COMPONENTS' });
        const highlightResp: unknown = await chrome.tabs.sendMessage(tabId, {
          type: 'HIGHLIGHT',
          payload: { componentId: 'comp-0', scrollIntoView: false },
        });
        return { ok: true, tabId, scanResp, highlightResp };
      });

      expect(scanOutcome.ok).toBe(true);
      const scanJson = JSON.stringify(scanOutcome.scanResp);
      expect(scanJson).toContain('shadowInnerWidget');
      expect(scanJson).toContain('accountHealthBanner');
      expect(scanJson).not.toContain(secretSid);

      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toBeVisible();

      if (typeof scanOutcome.tabId === 'number') {
        await serviceWorker.evaluate(async (tabId: number) => {
          await chrome.tabs.sendMessage(tabId, { type: 'CLEAR_HIGHLIGHT' });
        }, scanOutcome.tabId);
      }
      await expect(sfPage.locator('[data-sfpi-overlay="true"]')).toHaveCount(0);

      // 4. Sidepanel -> Background GET_PAGE_CONTEXT + CLEAR_CACHE + storage security check
      const contextResp: unknown = await sidePanelTab.evaluate(async (url: string) => {
        const res: unknown = await chrome.runtime.sendMessage({
          type: 'GET_PAGE_CONTEXT',
          payload: { tabUrl: url },
        });
        return res;
      }, targetUrl);

      const contextJson = JSON.stringify(contextResp);
      expect(contextJson).toContain('"objectApiName":"Account"');
      expect(contextJson).toContain('"name":"Enterprise Account"');
      expect(contextJson).toContain('"layoutName":"Account-Enterprise Account Layout"');
      expect(contextJson).toContain('"developerName":"Account_Enterprise_Page"');
      expect(contextJson).not.toContain(secretSid);
      expect(contextJson).not.toContain('Synthetic Sample Account');

      const storageDump = await serviceWorker.evaluate(async () => chrome.storage.local.get(null));
      const storageJson = JSON.stringify(storageDump);
      expect(storageJson).toContain('Account-Enterprise Account Layout');
      expect(storageJson).not.toContain(secretSid);
      expect(storageJson).not.toContain('Synthetic Sample Account');

      const clearResp: unknown = await sidePanelTab.evaluate(async () => {
        const res: unknown = await chrome.runtime.sendMessage({ type: 'CLEAR_CACHE' });
        return res;
      });
      expect(clearResp).toEqual({ ok: true, data: { ok: true } });

      const storageAfterClear = await serviceWorker.evaluate(async () =>
        chrome.storage.local.get(null),
      );
      expect(storageAfterClear).toEqual({});
      await sidePanelTab.close();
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
