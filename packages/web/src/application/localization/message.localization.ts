import type { ErrorKey, ErrorParams } from "@xtc-toaster/contract";

// The editor's own messages cross a layer boundary as { key, params? } (arch-txt-02): a key names a text in
// infrastructure/localization, params fill its placeholders. The shared rules and the server arrive with their keys
// from the contract registry; both sets are texts of this app, so a missing one fails typecheck.
export const EDITOR_TEXT_PARAMS = {
  "toast.not_json": [],
  "toast.not_toast": [],
  "group.empty_selection": [],
  "group.fixed_node": ["node"],
  "group.param_outside": [],
  "group.pixels_in": [],
  "group.pixels_out": [],
} as const satisfies Record<string, readonly string[]>;

export type EditorTextKey = keyof typeof EDITOR_TEXT_PARAMS;
export type MessageKey = EditorTextKey | ErrorKey;
export type MessageParams = ErrorParams;

export interface Message {
  key: MessageKey;
  params?: MessageParams;
}
