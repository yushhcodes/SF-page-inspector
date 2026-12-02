import { useState } from 'preact/hooks';
import { getCategoryLabel, type GroupedComponent } from '@/lib/dom/categorize';

interface ComponentRowProps {
  component: GroupedComponent;
  onHover: (componentId: string) => void;
  onLeave: () => void;
  onSelect: (componentId: string) => void;
}

export function ComponentRow({ component, onHover, onLeave, onSelect }: ComponentRowProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (event: MouseEvent): void => {
    event.stopPropagation();
    void navigator.clipboard.writeText(component.displayName).then(() => {
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
      }, 1200);
    });
  };

  return (
    <li
      class="component-row"
      onMouseEnter={() => {
        onHover(component.primaryId);
      }}
      onMouseLeave={onLeave}
    >
      <div
        class="component-row-clickable"
        role="button"
        tabIndex={0}
        onClick={() => {
          onSelect(component.primaryId);
        }}
        onFocus={() => {
          onHover(component.primaryId);
        }}
        onBlur={onLeave}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect(component.primaryId);
          }
        }}
        title="Hover to outline on page, click to scroll into view"
      >
        <div class="raw-row-main">
          <span class="raw-name">{component.displayName}</span>
          <div class="row-badges">
            {component.count > 1 && (
              <span class="badge count-badge" title={`${String(component.count)} instances`}>
                ×{component.count}
              </span>
            )}
            <span class="badge">{getCategoryLabel(component.category)}</span>
          </div>
        </div>
        <div class="raw-meta">
          &lt;{component.rawTag}&gt;
          {component.inShadowDom ? ' · shadowRoot' : ''}
        </div>
      </div>

      <button
        type="button"
        class="btn-copy"
        onClick={handleCopy}
        aria-label={`Copy component name ${component.displayName}`}
        title={`Copy ${component.displayName}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </li>
  );
}
