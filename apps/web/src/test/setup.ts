/**
 * Setup for Vitest. Runs for all test files.
 * - In jsdom: extends expect with jest-dom matchers, mocks ResizeObserver, cleanup after each test.
 * - In node (lib tests): only expect.extend; no DOM so cleanup/ResizeObserver are skipped.
 */
import * as matchers from "@testing-library/jest-dom/matchers";
import { expect, afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

expect.extend(matchers);

if (typeof document !== "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  afterEach(() => {
    cleanup();
  });
}
