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
      <section class="context-card" aria-label="Page context">
        <div class="context-loading">Loading Salesforce record context…</div>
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
          <dd class="context-sub">
            {context.flexiPage.status === 'resolved' && context.flexiPage.name !== null
              ? context.flexiPage.name
              : 'Detection implemented in Phase 5'}
          </dd>
        </div>
      </dl>

      {context.contextError !== undefined && (
        <div class="status-banner error compact" role="alert">
          {context.contextError.message}
        </div>
      )}
    </section>
  );
}
