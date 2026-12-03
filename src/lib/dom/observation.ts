export interface ObservationControllerOptions {
  onStart: () => void;
  onStop: () => void;
}

export interface ObservationController {
  acquire: () => number;
  release: () => number;
  forceStop: () => void;
  getConsumerCount: () => number;
  hasConsumers: () => boolean;
  isObserving: () => boolean;
}

/**
 * Tracks active inspector consumers and starts/stops DOM observation only while needed.
 */
export function createObservationController(
  options: ObservationControllerOptions,
): ObservationController {
  let consumers = 0;
  let observing = false;

  function acquire(): number {
    consumers += 1;
    if (consumers === 1 && !observing) {
      observing = true;
      options.onStart();
    }
    return consumers;
  }

  function release(): number {
    if (consumers === 0) {
      return 0;
    }
    consumers -= 1;
    if (consumers === 0 && observing) {
      observing = false;
      options.onStop();
    }
    return consumers;
  }

  function forceStop(): void {
    consumers = 0;
    if (observing) {
      observing = false;
      options.onStop();
    }
  }

  return {
    acquire,
    release,
    forceStop,
    getConsumerCount: () => consumers,
    hasConsumers: () => consumers > 0,
    isObserving: () => observing,
  };
}
