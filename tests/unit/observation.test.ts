import { describe, expect, it, vi } from 'vitest';
import { createObservationController } from '@/lib/dom/observation';

describe('createObservationController', () => {
  it('starts observing on the first acquire and stops on the last release', () => {
    let activeState: string | null = 'cached';
    const onStart = vi.fn();
    const onStop = vi.fn(() => {
      activeState = null;
    });

    const controller = createObservationController({ onStart, onStop });

    expect(controller.getConsumerCount()).toBe(0);
    expect(controller.hasConsumers()).toBe(false);
    expect(controller.isObserving()).toBe(false);

    // First acquire starts observing
    expect(controller.acquire()).toBe(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
    expect(controller.hasConsumers()).toBe(true);
    expect(controller.isObserving()).toBe(true);

    // Subsequent acquires do not re-start observing
    expect(controller.acquire()).toBe(2);
    expect(controller.acquire()).toBe(3);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(controller.getConsumerCount()).toBe(3);

    // Intermediate releases keep observing active
    expect(controller.release()).toBe(2);
    expect(controller.release()).toBe(1);
    expect(onStop).not.toHaveBeenCalled();
    expect(controller.isObserving()).toBe(true);

    // Final release stops observing and clears state
    expect(controller.release()).toBe(0);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(controller.hasConsumers()).toBe(false);
    expect(controller.isObserving()).toBe(false);
    expect(activeState).toBeNull();
  });

  it('never lets consumer count go below zero on extra releases', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const controller = createObservationController({ onStart, onStop });

    expect(controller.release()).toBe(0);
    expect(controller.release()).toBe(0);
    expect(controller.getConsumerCount()).toBe(0);
    expect(onStart).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();

    controller.acquire();
    expect(controller.release()).toBe(0);
    expect(controller.release()).toBe(0);
    expect(controller.getConsumerCount()).toBe(0);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('can re-acquire after stopping and forceStop clears all consumers', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const controller = createObservationController({ onStart, onStop });

    controller.acquire();
    controller.acquire();
    controller.forceStop();

    expect(controller.getConsumerCount()).toBe(0);
    expect(controller.isObserving()).toBe(false);
    expect(onStop).toHaveBeenCalledTimes(1);

    // Calling forceStop when already idle still runs onStop safely once only if needed? No, only stops if observing
    controller.forceStop();
    expect(onStop).toHaveBeenCalledTimes(1);

    // Can start observing again cleanly
    controller.acquire();
    expect(controller.getConsumerCount()).toBe(1);
    expect(controller.isObserving()).toBe(true);
    expect(onStart).toHaveBeenCalledTimes(2);
  });
});
