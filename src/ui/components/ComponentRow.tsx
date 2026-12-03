import { useState } from 'preact/hooks';
import { getCategoryLabel, type GroupedComponent } from '@/lib/dom/categorize';
import { CheckIcon, CopyIcon } from '@/ui/components/Icons';

interface ComponentRowProps {
  component: GroupedComponent;
  selected: boolean;
  onHover: (componentId: string) => void;
  onLeave: () => void;
  onSelect: (component: GroupedComponent) => void;
}

export function ComponentRow({
  component,
  selected,
  onHover,
  onLeave,
  onSelect,
}: ComponentRowProps) {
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
      class={`sfpi-row sfpi-cat-${component.filterCategory}${selected ? ' selected' : ''}`}
      data-component-key={component.key}
      data-selected={selected ? 'true' : undefined}
      onMouseEnter={() => {
        onHover(component.primaryId);
      }}
      onMouseLeave={onLeave}
    >
      <div
        class="sfpi-row-main"
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        onClick={() => {
          onSelect(component);
        }}
        onFocus={() => {
          onHover(component.primaryId);
        }}
        onBlur={onLeave}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect(component);
          }
        }}
        title="Hover to outline on page · Click to scroll into view"
      >
        <div class="sfpi-row-top">
          <span class="sfpi-row-name">{component.displayName}</span>
          <div class="sfpi-row-badges">
            {component.count > 1 && (
              <span
                class="sfpi-pill sfpi-pill-count"
                title={`${String(component.count)} instances on page`}
              >
                ×{component.count}
              </span>
            )}
            <span class={`sfpi-pill sfpi-cat-pill sfpi-cat-${component.filterCategory}`}>
              {getCategoryLabel(component.category)}
            </span>
          </div>
        </div>

        <div class="sfpi-row-sub mono">
          <span class="sfpi-row-tag">&lt;{component.rawTag}&gt;</span>
          {component.inShadowDom && <span class="sfpi-shadow-tag">shadow</span>}
        </div>
      </div>

      <button
        type="button"
        class={`sfpi-copy-btn${copied ? ' copied' : ''}`}
        onClick={handleCopy}
        aria-label={`Copy component name ${component.displayName}`}
        title={copied ? 'Copied!' : `Copy ${component.displayName}`}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </li>
  );
}
