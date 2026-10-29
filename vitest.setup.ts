import "@testing-library/jest-dom/vitest";

/**
 * Deterministic Storage mock.
 *
 * Node >= 22 ships a global `localStorage` stub that conflicts with jsdom's
 * implementation under vitest, so all tests use one predictable in-memory
 * Storage instead. It is per-file (vitest runs setup per test file) and the
 * storage tests clear it between cases.
 */
class MemoryStorage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.store.set(String(key), String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

const sharedStorage = new MemoryStorage();

try {
  Object.defineProperty(globalThis, "localStorage", {
    value: sharedStorage,
    configurable: true,
  });
} catch {
  /* keep environment default */
}
try {
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", {
      value: sharedStorage,
      configurable: true,
    });
  }
} catch {
  /* keep environment default */
}

// jsdom implements <dialog> parsing but not showModal/close behavior yet.
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    value: function showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    configurable: true,
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    value: function close(this: HTMLDialogElement) {
      this.open = false;
    },
    configurable: true,
  });
}
