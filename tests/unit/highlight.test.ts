import { describe, expect, it, vi } from 'vitest';
import { HIGHLIGHT_OVERLAY_ATTR, createHighlightManager } from '@/lib/dom/highlight';

describe('createHighlightManager', () => {
  it('renders a non-destructive fixed overlay with escaped textContent and clears it', () => {
    document.body.innerHTML = '<c-sample-card>Hello</c-sample-card>';
    const target = document.querySelector('c-sample-card');
    expect(target).not.toBeNull();
    if (target === null) {
      return;
    }

    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
      top: 40,
      left: 20,
      width: 240,
      height: 80,
      right: 260,
      bottom: 120,
      x: 20,
      y: 40,
      toJSON: () => ({}),
    });

    const scrollSpy = vi.fn();
    target.scrollIntoView = scrollSpy;

    const manager = createHighlightManager(document);
    const ok = manager.highlight(target, {
      scrollIntoView: true,
      label: '<script>sampleCard</script>',
    });

    expect(ok).toBe(true);
    expect(manager.isActive()).toBe(true);
    expect(scrollSpy).toHaveBeenCalledTimes(1);

    const overlay = document.querySelector(`[${HIGHLIGHT_OVERLAY_ATTR}="true"]`);
    expect(overlay).not.toBeNull();
    expect(overlay?.textContent).toBe('<script>sampleCard</script>');
    expect(overlay?.querySelector('script')).toBeNull();

    manager.clear();
    expect(manager.isActive()).toBe(false);
    expect(document.querySelector(`[${HIGHLIGHT_OVERLAY_ATTR}="true"]`)).toBeNull();
  });

  it('returns false and clears overlay when target element is detached', () => {
    document.body.innerHTML = '<c-sample-card></c-sample-card>';
    const target = document.querySelector('c-sample-card');
    expect(target).not.toBeNull();
    if (target === null) {
      return;
    }

    const manager = createHighlightManager(document);
    expect(manager.highlight(target, { label: 'sampleCard' })).toBe(true);
    target.remove();

    expect(manager.highlight(target, { label: 'sampleCard' })).toBe(false);
    expect(manager.isActive()).toBe(false);
  });
});
