import { scanDocument } from '@/lib/dom/scanner';
import { parseExtensionMessage, type GetComponentsResponse } from '@/lib/messages';
import { SALESFORCE_MATCH_PATTERNS } from '@/lib/url';

export default defineContentScript({
  matches: [...SALESFORCE_MATCH_PATTERNS],
  runAt: 'document_idle',
  main() {
    chrome.runtime.onMessage.addListener(
      (
        rawMessage: unknown,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response: GetComponentsResponse) => void,
      ) => {
        const parsed = parseExtensionMessage(rawMessage);
        if (!parsed.ok) {
          sendResponse({ ok: false, error: parsed.error });
          return false;
        }

        if (parsed.data.type === 'GET_COMPONENTS') {
          try {
            const scanResult = scanDocument(document.body, window.location.href);
            sendResponse({ ok: true, data: scanResult });
          } catch (error: unknown) {
            const message =
              error instanceof Error ? error.message : 'Failed to scan Lightning DOM.';
            sendResponse({
              ok: false,
              error: {
                code: 'UNEXPECTED_ERROR',
                message,
              },
            });
          }
          return false;
        }

        return false;
      },
    );
  },
});
