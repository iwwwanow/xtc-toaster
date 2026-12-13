import { z } from "zod";

// The registry of user-facing messages that cross the ws / http boundary (arch-txt-02): every key names a text in
// web's `infrastructure/localization/`, every placeholder the text may use. The registry is what makes the set
// exhaustive — a key without a text or a text with an unknown placeholder fails the web localization test.
export const ERROR_PARAMS = {
  // what the graph is missing on the way from the input to the output
  "error.no_path": [],
  "error.link_layer": [],
  "error.show_layer": [],
  "error.layer_limit": ["max"],
  "error.no_image": [],
  "error.image_not_found": [],
  // lib refused the geometry (a singular matrix of a degenerate perspective / homography)
  "error.render_failed": [],
  // the server went silent — web's own deadline (rel-05), the server never sends it
  "error.render_timeout": [],
  // the animation export
  "error.no_animation": [],
  "error.frame_limit": ["max"],
  // the ws message itself
  "error.invalid_message": [],
  "error.version_mismatch": [],
  "error.invalid_graph": ["path"],
  // the graph rules zod can't check (validate.ts)
  "error.link_param": [],
  "error.link_delay_source": [],
  "error.numeric_param_only": [],
  "error.driver_one_input": ["type"],
  "error.link_delay_row": [],
  "error.link_track": [],
  "error.keys_on_one_frame": [],
  "error.duplicate_node": [],
  "error.one_input_output": [],
  "error.one_animation": [],
  "error.edge_missing_node": [],
  "error.self_link": [],
  "error.into_input": [],
  "error.out_of_output": [],
  "error.out_of_animation": [],
  "error.track_per_param": [],
  "error.delay_link_target": [],
  "error.param_link_target": [],
  "error.driver_links_param": ["type"],
  "error.layer_row": [],
  "error.handle_target": [],
  "error.one_link_per_input": [],
  "error.graph_loop": [],
  // the group rules
  "error.group_input_row": [],
  "error.group_ends": [],
  "error.node_outside_group": ["type"],
  "error.group_missing": [],
  "error.group_param": [],
  "error.out_of_bounds": ["param"],
  "error.group_one_input": [],
  "error.duplicate_group": [],
  "error.group_loop": [],
  "error.group_ends_placement": [],
  // the upload
  "upload.too_large": ["megabytes"],
  // the picture itself, not its file: the stored pixels exceed the cap
  "upload.too_many_megapixels": ["megapixels"],
  "upload.unsupported_format": [],
} as const satisfies Record<string, readonly string[]>;

export type ErrorKey = keyof typeof ERROR_PARAMS;
export type ErrorParams = Record<string, string | number>;

const keys = Object.keys(ERROR_PARAMS) as [ErrorKey, ...ErrorKey[]];

export const ErrorKeySchema = z.enum(keys);
export const ErrorParamsSchema = z.record(z.string(), z.union([z.string(), z.number()]));

// what application throws and presentation sends: the key and its values, never the text
export const UserMessageSchema = z.object({
  key: ErrorKeySchema,
  params: ErrorParamsSchema.optional(),
});
export type UserMessage = z.infer<typeof UserMessageSchema>;
