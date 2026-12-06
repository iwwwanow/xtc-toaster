// The only place that reads import.meta.env: entrypoints load the config and pass it down (arch-bnd-08, once the
// playbook names the file). Dev-only values come from vite.config.ts's `define`, the release tag from the Docker job.

export type AppConfig = {
  // the semantic-release tag baked into the image, "dev" otherwise
  appVersion: string;
  // dev only: `?toast=<name>` reads a test toast / preset from there
  debugToastUrl: string | null;
  // dev only: the `?menu` page listing every test toast
  debugToastsUrl: string | null;
  // dev only: the picture the page uploads on open
  debugImageUrl: string | null;
};

export type AppEnv = {
  APP_VERSION?: string;
  DEBUG_TOAST_URL?: string;
  DEBUG_TOASTS_URL?: string;
  DEBUG_IMAGE_URL?: string;
};

export const loadConfig = (env: AppEnv = import.meta.env as AppEnv): AppConfig => ({
  appVersion: env.APP_VERSION || "dev",
  debugToastUrl: env.DEBUG_TOAST_URL || null,
  debugToastsUrl: env.DEBUG_TOASTS_URL || null,
  debugImageUrl: env.DEBUG_IMAGE_URL || null,
});
