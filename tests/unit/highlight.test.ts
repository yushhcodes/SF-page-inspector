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

  it('uses shadow child bounds when a custom element host collapses to 0x0', () => {
    document.body.innerHTML = '';
    const host = document.createElement('c-collapsed-host');
    const shadow = host.attachShadow({ mode: 'open' });
    const card = document.createElement('lightning-card');
    shadow.appendChild(card);
    document.body.appendChild(host);

    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      width: 0,
      height: 0,
      right: 0,
      bottom: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
      top: 50,
      left: 30,
      width: 320,
      height: 140,
      right: 350,
      bottom: 190,
      x: 30,
      y: 50,
      toJSON: () => ({}),
    });

    const manager = createHighlightManager(document);
    expect(manager.highlight(host, { label: 'collapsedHost' })).toBe(true);

    const overlay = document.querySelector<HTMLElement>(`[${HIGHLIGHT_OVERLAY_ATTR}="true"]`);
    expect(overlay).not.toBeNull();
    expect(overlay?.style.top).toBe('50px');
    expect(overlay?.style.left).toBe('30px');
    expect(overlay?.style.width).toBe('320px');
    expect(overlay?.style.height).toBe('140px');
  });
});
