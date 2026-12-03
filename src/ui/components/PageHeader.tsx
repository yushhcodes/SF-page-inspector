import { useState } from 'preact/hooks';
import { formatErrorGuidance } from '@/lib/salesforce/client';
import type { LightningPageType, PageContext } from '@/types';
import { CopyButton } from '@/ui/components/CopyButton';
import { ChevronIcon } from '@/ui/components/Icons';

interface PageHeaderProps {
  context: PageContext | null;
  loading: boolean;
}

const MAX_INLINE_CANDIDATES = 2;

function formatPageTypeLabel(pageType: LightningPageType): string {
  switch (pageType) {
    case 'record':
      return 'Record Page';
    case 'list':
      return 'List View';
    case 'object_home':
      return 'Object Home';
    case 'home':
      return 'Home';
    case 'app_page':
      return 'App Page';
    case 'setup':
      return 'Setup';
    case 'app_builder':
      return 'App Builder';
    case 'unknown':
      return 'Lightning Page';
  }
}

export function PageHeader({ context, loading }: PageHeaderProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAllCandidates, setShowAllCandidates] = useState(false);

  if (loading && context === null) {
    return (
      <section class="sfpi-context" aria-label="Page context" aria-busy="true">
        <div class="sfpi-context-skeleton" role="status" aria-live="polite">
          <span class="sfpi-pulse-dot" aria-hidden="true" />
          <span>Loading Salesforce record context…</span>
        </div>
      </section>
    );
  }

  if (context === null) {
    return null;
  }

  const candidates = context.flexiPage.candidates;
  const visibleCandidates = showAllCandidates
    ? candidates
    : candidates.slice(0, MAX_INLINE_CANDIDATES);
  const hiddenCandidateCount = candidates.length - visibleCandidates.length;

  return (
    <section class="sfpi-context" aria-label="Page context">
      <div class="sfpi-context-head">
        <div class="sfpi-context-title-row">
          <div class="sfpi-context-identity">
            <span class="sfpi-object-name">{context.objectApiName ?? 'Lightning Page'}</span>
            {context.objectApiName !== null && (
              <CopyButton
                value={context.objectApiName}
                label={`Copy object API name ${context.objectApiName}`}
                title={`Copy object API name (${context.objectApiName})`}
              />
            )}
            <span class="sfpi-pill sfpi-pill-accent">{formatPageTypeLabel(context.pageType)}</span>
          </div>

          {context.recordId !== null && (
            <CopyButton
              value={context.recordId}
              inlineText={context.recordId}
              label={`Copy Record ID ${context.recordId}`}
              title={`Copy Record ID (${context.recordId})`}
              className="sfpi-id-pill mono"
            />
          )}
        </div>

        <div class="sfpi-context-subrow">
          <span class="sfpi-org-host mono" title={context.orgHost}>
            {context.orgHost}
          </span>
          {context.recordId !== null && (
            <button
              type="button"
              class="sfpi-collapse-btn"
              onClick={() => {
                setCollapsed((prev) => !prev);
              }}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand page metadata' : 'Collapse page metadata'}
              title={collapsed ? 'Show details' : 'Hide details'}
            >
              <span>{collapsed ? 'Details' : 'Hide'}</span>
              <ChevronIcon collapsed={collapsed} />
            </button>
          )}
        </div>
      </div>

      {context.recordId === null && context.contextError === undefined && (
        <div class="sfpi-note-bar" role="status">
          Record Type, Page Layout, and FlexiPage apply to record pages.
        </div>
      )}

      {context.recordId !== null && !collapsed && (
        <dl class="sfpi-meta-grid">
          <div class="sfpi-meta-row">
            <dt>Record Type</dt>
            <dd>
              {context.recordType !== null ? (
                <div class="sfpi-meta-value-wrap" title={`ID: ${context.recordType.id}`}>
                  <span class="sfpi-meta-inline">
                    <span class="sfpi-meta-strong">{context.recordType.name}</span>
                    <CopyButton
                      value={context.recordType.name}
                      label={`Copy record type name ${context.recordType.name}`}
                      title={`Copy record type name (${context.recordType.name})`}
                    />
                  </span>
                  {context.recordType.developerName !== null && (
                    <CopyButton
                      value={context.recordType.developerName}
                      inlineText={context.recordType.developerName}
                      label={`Copy record type developer name ${context.recordType.developerName}`}
                      title={`Copy record type developer name (${context.recordType.developerName})`}
                      className="sfpi-chip-copy mono"
                    />
                  )}
                </div>
              ) : (
                <span class="sfpi-meta-muted">—</span>
              )}
            </dd>
          </div>

          <div class="sfpi-meta-row sfpi-meta-row-stack">
            <dt title="Controls fields, related lists &amp; buttons">
              <span>Page Layout</span>
              <span class="sfpi-meta-role">controls fields &amp; related lists</span>
            </dt>
            <dd>
              {context.layoutName !== null ? (
                <span
                  class="sfpi-meta-inline"
                  title={
                    context.layoutId !== null
                      ? `Layout ID: ${context.layoutId} — controls fields, related lists & buttons`
                      : 'Controls fields, related lists & buttons'
                  }
                >
                  <span class="sfpi-meta-strong">{context.layoutName}</span>
                  <CopyButton
                    value={context.layoutName}
                    label={`Copy layout name ${context.layoutName}`}
                    title={`Copy layout name (${context.layoutName})`}
                  />
                </span>
              ) : context.layoutId !== null ? (
                <span class="mono sfpi-meta-muted">{context.layoutId}</span>
              ) : (
                <span class="sfpi-meta-muted">—</span>
              )}
            </dd>
          </div>

          <div class="sfpi-meta-row sfpi-meta-row-stack">
            <dt title="Lightning Record Page — controls which components appear">
              <span>FlexiPage</span>
              <span class="sfpi-meta-role">controls components</span>
              {context.flexiPage.status === 'candidates' && candidates.length > 0 && (
                <span class="sfpi-pill sfpi-pill-muted">Possible match</span>
              )}
            </dt>
            <dd>
              {context.flexiPage.status === 'resolved' && context.flexiPage.name !== null ? (
                <span class="sfpi-meta-inline">
                  <span class="sfpi-meta-strong">{context.flexiPage.name}</span>
                  <CopyButton
                    value={context.flexiPage.name}
                    label={`Copy FlexiPage API name ${context.flexiPage.name}`}
                    title={`Copy FlexiPage API name (${context.flexiPage.name})`}
                  />
                </span>
              ) : context.flexiPage.status === 'candidates' && candidates.length > 0 ? (
                <div class="sfpi-candidates">
                  <ul class="sfpi-candidate-list">
                    {visibleCandidates.map((candidate) => (
                      <li key={candidate.id} class="sfpi-candidate-item">
                        <span class="sfpi-candidate-label">{candidate.masterLabel}</span>
                        <CopyButton
                          value={candidate.developerName}
                          inlineText={candidate.developerName}
                          label={`Copy FlexiPage API name ${candidate.developerName}`}
                          title={`Copy FlexiPage API name (${candidate.developerName})`}
                          className="sfpi-chip-copy mono"
                        />
                      </li>
                    ))}
                  </ul>
                  {candidates.length > MAX_INLINE_CANDIDATES && (
                    <button
                      type="button"
                      class="sfpi-link-btn"
                      onClick={() => {
                        setShowAllCandidates((prev) => !prev);
                      }}
                    >
                      {showAllCandidates
                        ? 'Show fewer'
                        : `+${String(hiddenCandidateCount)} more candidate${hiddenCandidateCount === 1 ? '' : 's'}`}
                    </button>
                  )}
                </div>
              ) : (
                <span class="sfpi-meta-muted">{context.flexiPage.note ?? '—'}</span>
              )}
            </dd>
          </div>
        </dl>
      )}

      {context.contextError !== undefined && (
        <div class="sfpi-alert sfpi-alert-error" role="alert">
          {formatErrorGuidance(context.contextError)}
        </div>
      )}
    </section>
  );
}
