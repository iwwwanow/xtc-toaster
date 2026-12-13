// frozen at 1 since app 1.0 (13.12): an optional field keeps the version,
// a breaking change is `+1` with a migration
export const TOAST_GRAPH_VERSION = 1 as const;

// a layers node layer name the user typed
export const LAYER_NAME_MAX = 40;

export const UPLOAD_MAX_MEGAPIXELS = 2;
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
