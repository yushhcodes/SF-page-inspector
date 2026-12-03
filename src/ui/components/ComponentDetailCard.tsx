import { getCategoryLabel, toFilterCategory } from '@/lib/dom/categorize';
import { buildComponentSetupUrl, buildRetrieveCommand } from '@/lib/salesforce/quickActions';
import type { ComponentCategory } from '@/types';
import { CopyButton } from '@/ui/components/CopyButton';
import { CloseIcon, ExternalLinkIcon, TerminalIcon } from '@/ui/components/Icons';

export interface SelectedComponentDetails {
  name: string;
  displayName: string;
  rawTag: string;
  namespace: string;
  category: ComponentCategory;
  count: number;
  inShadowDom: boolean;
}

interface ComponentDetailCardProps {
  component: SelectedComponentDetails;
  orgHost: string | null;
  onClose: () => void;
}

export function ComponentDetailCard({ component, orgHost, onClose }: ComponentDetailCardProps) {
  const filterCategory = toFilterCategory(component.category);
  const retrieve = buildRetrieveCommand({
    kind: 'component',
    category: component.category,
    namespace: component.namespace,
    name: component.name,
    rawTag: component.rawTag,
  });
  const setupUrl = buildComponentSetupUrl(orgHost, component.category);

  return (
    <section class="sfpi-detail-card" aria-label="Selected component details">
      <div class="sfpi-detail-head">
        <div class="sfpi-detail-title-wrap">
          <span class="sfpi-detail-eyebrow">Selected Component</span>
          <span class="sfpi-meta-inline">
            <span class="sfpi-detail-name">{component.displayName}</span>
            <CopyButton
              value={component.displayName}
              label={`Copy component name ${component.displayName}`}
              title={`Copy ${component.displayName}`}
            />
          </span>
        </div>
        <button
          type="button"
          class="sfpi-icon-btn"
          onClick={onClose}
          aria-label="Close component details"
          title="Close details"
        >
          <CloseIcon />
        </button>
      </div>

      <dl class="sfpi-detail-grid">
        <div class="sfpi-detail-item">
          <dt>Raw tag</dt>
          <dd class="mono">&lt;{component.rawTag}&gt;</dd>
        </div>

        <div class="sfpi-detail-item">
          <dt>Namespace</dt>
          <dd class="mono">{component.namespace}</dd>
        </div>

        <div class="sfpi-detail-item">
          <dt>Category</dt>
          <dd>
            <span class={`sfpi-pill sfpi-cat-pill sfpi-cat-${filterCategory}`}>
              {getCategoryLabel(component.category)}
            </span>
          </dd>
        </div>

        <div class="sfpi-detail-item">
          <dt>On page</dt>
          <dd>
            {component.count} {component.count === 1 ? 'time' : 'times'}
          </dd>
        </div>
      </dl>

      <div class="sfpi-quick-actions">
        {retrieve.supported ? (
          <CopyButton
            value={retrieve.command}
            inlineText="Copy retrieve command"
            label={`Copy retrieve command for ${component.displayName}`}
            title={retrieve.command}
            icon={<TerminalIcon />}
            className="sfpi-action-btn"
          />
        ) : (
          <button
            type="button"
            class="sfpi-action-btn sfpi-action-disabled"
            disabled
            title={retrieve.reason}
            aria-label={`Copy retrieve command unavailable: ${retrieve.reason}`}
          >
            <TerminalIcon />
            <span>Copy retrieve command</span>
          </button>
        )}

        {setupUrl !== null && (
          <a
            href={setupUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="sfpi-action-link"
            title="Open Lightning Components in Salesforce Setup"
            aria-label="Open Lightning Components in Setup"
          >
            <span>Open in Setup</span>
            <ExternalLinkIcon />
          </a>
        )}
      </div>
    </section>
  );
}
