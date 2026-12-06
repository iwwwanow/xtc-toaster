import { describe, expect, test } from "bun:test";
import { loadConfig } from "../src/config";

describe("loadConfig", () => {
  test("unset env (a build / a local dev server without the plugins) — defaults", () => {
    expect(loadConfig({})).toEqual({
      appVersion: "dev",
      debugToastUrl: null,
      debugToastsUrl: null,
      debugImageUrl: null,
    });
  });

  test("the release tag and the dev-only urls pass through", () => {
    expect(
      loadConfig({
        APP_VERSION: "1.2.0",
        DEBUG_TOAST_URL: "/debug-toast",
        DEBUG_TOASTS_URL: "/debug-toasts",
        DEBUG_IMAGE_URL: "/debug-image",
      }),
    ).toEqual({
      appVersion: "1.2.0",
      debugToastUrl: "/debug-toast",
      debugToastsUrl: "/debug-toasts",
      debugImageUrl: "/debug-image",
    });
  });
});
