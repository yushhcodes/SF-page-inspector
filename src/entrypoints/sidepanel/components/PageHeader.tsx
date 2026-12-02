import { formatErrorGuidance } from '@/lib/salesforce/client';
import type { LightningPageType, PageContext } from '@/types';

interface PageHeaderProps {
  context: PageContext | null;
  loading: boolean;
}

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
  if (loading && context === null) {
    return (
      <section class="context-card" aria-label="Page context" aria-busy="true">
        <div class="context-loading" role="status" aria-live="polite">
          Loading Salesforce record context…
        </div>
      </section>
    );
  }

  if (context === null) {
    return null;
  }

  return (
    <section class="context-card" aria-label="Page context">
      <div class="context-top">
        <span class="context-object">{context.objectApiName ?? 'No Object'}</span>
        <span class="badge">{formatPageTypeLabel(context.pageType)}</span>
      </div>

      <dl class="context-grid">
        <div class="context-item">
          <dt>Org Host</dt>
          <dd class="mono">{context.orgHost}</dd>
        </div>

        <div class="context-item">
          <dt>Record ID</dt>
          <dd class="mono">{context.recordId ?? '—'}</dd>
        </div>

        <div class="context-item">
          <dt>Record Type</dt>
          <dd>
            {context.recordType !== null ? (
              <span>
                <strong>{context.recordType.name}</strong>
                {context.recordType.developerName !== null
                  ? ` (${context.recordType.developerName})`
                  : ''}
                <span class="context-sub mono"> · {context.recordType.id}</span>
              </span>
            ) : (
              '—'
            )}
          </dd>
        </div>

        <div class="context-item">
          <dt>Page Layout (controls fields, related lists &amp; buttons)</dt>
          <dd>
            {context.layoutName !== null ? (
              <span>
                <strong>{context.layoutName}</strong>
                {context.layoutId !== null ? (
                  <span class="context-sub mono"> · {context.layoutId}</span>
                ) : null}
              </span>
            ) : context.layoutId !== null ? (
              <span class="mono">{context.layoutId}</span>
            ) : (
              '—'
            )}
          </dd>
        </div>

        <div class="context-item">
          <dt>Lightning Record Page / FlexiPage (controls components)</dt>
          <dd>
            {context.flexiPage.status === 'resolved' && context.flexiPage.name !== null ? (
              <strong>{context.flexiPage.name}</strong>
            ) : context.flexiPage.status === 'candidates' &&
              context.flexiPage.candidates.length > 0 ? (
              <div class="flexipage-candidates">
                <div class="candidate-header">
                  <span class="badge candidate-badge">Candidates (unconfirmed)</span>
                  {context.flexiPage.note !== undefined && (
                    <span class="context-sub">{context.flexiPage.note}</span>
                  )}
                </div>
                <ul class="candidate-list">
                  {context.flexiPage.candidates.map((candidate) => (
                    <li key={candidate.id} class="candidate-item">
                      <span>{candidate.masterLabel}</span>
                      <span class="context-sub mono"> ({candidate.developerName})</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <span class="context-sub">{context.flexiPage.note ?? '—'}</span>
            )}
          </dd>
        </div>
      </dl>

      {context.recordId === null && context.contextError === undefined && (
        <div class="status-banner compact" role="status">
          No record ID on this URL — record type, page layout, and FlexiPage apply to record pages.
        </div>
      )}

      {context.contextError !== undefined && (
        <div class="status-banner error compact" role="alert">
          {formatErrorGuidance(context.contextError)}
        </div>
      )}
    </section>
  );
}
