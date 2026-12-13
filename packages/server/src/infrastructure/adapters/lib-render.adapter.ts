import type { ChannelNode, CornersNode } from "@xtc-toaster/contract";
import { Channel, Color, Composition } from "@xtc-toaster/lib/domain";
import type { LayerDimensions, Quad } from "@xtc-toaster/lib/domain";
import type { ImageSize, PixelNode, Pixels, RenderOps, RenderRow } from "server/domain";

// 35 mm equivalent like a blender camera with sensor fit Auto: the 36 mm sensor
// spans the larger side of the image, so a lens frames portrait and landscape alike
export const focalLengthPx = (mm: number, { width, height }: LayerDimensions) =>
  (mm / 36) * Math.max(width, height);

// contract percent of the image size → lib px
export const percentPx = (percent: number, size: number) => (percent / 100) * size;

const tanDeg = (degrees: number) => Math.tan((Math.PI / 180) * degrees);

// contract percent of the image → lib px, TL TR BR BL; 0 / 100 % are the first / last pixel,
// so the untouched corners give exactly the identity (lib maps the source corners the same way)
export const cornersQuad = (corners: CornersNode["data"], { width, height }: LayerDimensions): Quad => {
  const at = (x: number, y: number) => ({ x: (x / 100) * (width - 1), y: (y / 100) * (height - 1) });
  return [
    at(corners.topLeftX, corners.topLeftY),
    at(corners.topRightX, corners.topRightY),
    at(corners.bottomRightX, corners.bottomRightY),
    at(corners.bottomLeftX, corners.bottomLeftY),
  ];
};

const CHANNEL: Record<ChannelNode["data"]["channel"], Channel> = {
  red: Channel.Red,
  green: Channel.Green,
  blue: Channel.Blue,
  alpha: Channel.Alpha,
};

// The domain's RenderOps on lib: one node type → one Layer method, contract units → lib's (percent → px, mm → px,
// degrees → shear factor, hex → Color). lib's ops are eager and a few replace the buffer — `apply` hands back
// `layer.imageData`, never the argument.
export class LibRenderAdapter implements RenderOps {
  // Math.random is a platform concern, allowed in infrastructure; the domain gets a function
  // (tests pass a fixed generator)
  constructor(private readonly random: () => number = Math.random) {}

  apply(node: PixelNode, pixels: Pixels, { width, height }: ImageSize): Pixels {
    const layer = new Composition(width, height).createLayerFromPixelData(pixels);
    switch (node.type) {
      case "colorNoise":
        layer.colorNoise({ deviationCoefficient: node.data.deviationCoefficient }, this.random);
        break;
      case "selectColor":
        // lib takes the tolerance normalized to the wheel
        layer.selectColor({ hue: node.data.hue, tolerance: node.data.tolerance / 360 });
        break;
      case "turn3d":
        // contract has mm, lib takes px of the image
        layer.turn3d({ angle: node.data.angle, focalLength: focalLengthPx(node.data.focalLength, { width, height }) });
        break;
      case "blur":
        layer.blur({ radius: node.data.radius });
        break;
      case "selectVivid":
        // contract has percent for both, lib takes the tolerance normalized
        layer.selectVivid({ saturation: node.data.saturation, tolerance: node.data.tolerance / 100 });
        break;
      case "selectBright":
        layer.selectBright({ value: node.data.value, tolerance: node.data.tolerance / 100 });
        break;
      case "channel":
        layer.channel(CHANNEL[node.data.channel]);
        break;
      case "move":
        // contract has percent of the image size, lib takes px
        layer.move({ x: percentPx(node.data.x, width), y: percentPx(node.data.y, height) });
        break;
      case "rotate":
        layer.rotate({ angle: node.data.angle });
        break;
      case "scale":
        layer.scale({ x: node.data.x, y: node.data.y });
        break;
      case "skew":
        // contract has degrees, lib takes the shear factor
        layer.skew({ x: tanDeg(node.data.x), y: tanDeg(node.data.y) });
        break;
      case "corners":
        layer.corners(cornersQuad(node.data, { width, height }));
        break;
      case "matrix":
        layer.matrix(node.data.matrix);
        break;
      case "fill":
        layer.fill(Color.fromHex(node.data.color));
        break;
      case "tint":
        layer.tint(Color.fromHex(node.data.color));
        break;
    }
    return layer.imageData;
  }

  // rows bottom → top; opacity is lib's per-layer option, baked at render
  compose(rows: RenderRow[], { width, height }: ImageSize): Pixels {
    const composition = new Composition(width, height);
    for (const { data, opacity, blendMode } of rows) {
      const layer = composition.createLayerFromPixelData(data);
      if (opacity < 1) layer.opacity(opacity);
      layer.setBlendMode(blendMode);
    }
    return composition.render();
  }
}
