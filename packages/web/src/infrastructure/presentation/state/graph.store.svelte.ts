import { graphAtFrame, GROUP_SEPARATOR, drivenValues, expandGroups } from "@xtc-toaster/contract";
import type { FlowNodeOf } from "../../../application";
import { ExposedParamsUseCase, FlowMapper, FrameGraphUseCase, ParamValueUseCase, TrackParamUseCase, groupOf } from "../../../application";
import type { Session } from "./editor.store.svelte";

const exposedParams = new ExposedParamsUseCase();
const trackParam = new TrackParamUseCase();
const paramValue = new ParamValueUseCase();
const withoutAnimation = new FrameGraphUseCase();

// What the graph on screen means: the toast as a graph, the values at the playhead, the one frame a render sends.
// Everything here is derived from the repository and the ui state — nothing is stored.
export class GraphState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }

  constructor(session: Session) {
    this.store = session;
  }

  imageId = $derived(
    this.session.flow.rootNodes.find(
      (node): node is FlowNodeOf<"input"> => node.type === "input",
    )?.data.imageId ?? null,
  );
  animationNode = $derived(
    this.session.flow.rootNodes.find(
      (node): node is FlowNodeOf<"animation"> => node.type === "animation",
    ),
  );

  private graph = $derived(
    FlowMapper.toGraph(
      this.session.flow.rootNodes,
      this.session.flow.rootEdges,
      this.session.repository.export,
      this.session.flow.groups,
    ),
  );
  // the groups' instances turned into their insides — what is rendered, what the tracks reach
  private expanded = $derived(expandGroups(this.graph));
  // what the tracks and the value nodes put into the params at the playhead; inside a group — what its own value and
  // factor nodes put there (its instances may each be animated apart)
  private driven = $derived(
    this.session.flow.openGroup
      ? drivenValues(
          FlowMapper.toGraph(this.session.flow.openGroup.nodes, this.session.flow.openGroup.edges),
          this.session.playback.frame,
        )
      : drivenValues(this.expanded, this.session.playback.frame),
  );
  // what one render needs: the frame under the playhead, without the animation node, the groups expanded
  private frameGraph = $derived(
    withoutAnimation.execute(graphAtFrame(this.expanded, this.session.playback.frame)),
  );
  // only what goes to the server — where the nodes stand and what is selected don't count as a graph change
  graphKey = $derived(JSON.stringify(this.frameGraph));

  // the animation node stays live during a render: scrubbing and setting keys would otherwise wait for every frame's
  // render, and latest-wins already drops what they make stale. Not during an export: the server takes one message
  // at a time, and a render sent now would replace the waiting export
  animationLocked = $derived(
    !this.session.connected ||
      this.session.io.uploading ||
      this.session.export.exporting !== null,
  );

  // the graph a render sends — the render queue and an export both take it
  get renderGraph() {
    return this.frameGraph;
  }
  // the whole toast as it goes to an export (the animation node included)
  get exportGraph() {
    return this.graph;
  }
  // what one export needs: is anything animated at all
  get animated() {
    return this.expanded;
  }

  // a param's value at the playhead; null — no track with keys and no value node drives it. An instance's exposed
  // param is what reaches its inner node
  animatedValue(nodeId: string, param: string): number | null {
    const node = this.session.flow.nodes.find(({ id }) => id === nodeId);
    const exposed =
      node?.type === "group"
        ? exposedParams.execute(this.session.flow.groups, groupOf(this.session.flow.groups, node)).find(
            ({ id }) => id === param,
          )
        : undefined;
    if (exposed)
      return (
        this.driven.get([nodeId, ...exposed.path].join(GROUP_SEPARATOR))?.[
          exposed.endParam
        ] ?? null
      );
    return this.driven.get(nodeId)?.[param] ?? null;
  }

  // the value or factor node a param is wired into — it sets the param, not a track; null — none
  driverOf(nodeId: string, param: string): "value" | "factor" | null {
    const link = this.session.flow.edges.find(
      ({ source, sourceHandle }) => source === nodeId && sourceHandle === param,
    );
    const type = link && this.session.flow.nodes.find(({ id }) => id === link.target)?.type;
    return type === "value" || type === "factor" ? type : null;
  }

  // the param a track drives, its value in the node's own data
  trackParamValue(nodeId: string, trackId: string): number | null {
    const param = trackParam.execute(this.session.flow.nodes, this.session.flow.edges, nodeId, trackId);
    return param
      ? paramValue.execute(this.session.flow.nodes, param.node.id, param.param, this.session.flow.groups)
      : null;
  }
}
