<p align="center">
  <img src="assets/logo/logo-color.png" alt="xtc toaster" width="220" />
</p>
<p align="center">
  <img src="packages/toasts/src/toasts/toast-3_matisse/xtc-toaster_20261213-230209.gif" alt="toast-3 matisse, rendered" width="320" />
</p>

# xtc toaster

Node editor for layer-based pixel processing. Upload a picture, build a toast — a graph `input → … → output` of effect, mask and transform nodes — the server renders it, download the png, export / import the toast as a file.

Status: `1.0` (released 13.12). The toast format (`TOAST_GRAPH_VERSION 1`) is frozen: a breaking change bumps the version with a migration. Nodes — every single-layer operation lib has: hue noise, blur; hue / saturation / value mask; isolate channel; fill, tint, opacity; translate, rotate, scale, skew, perspective, homography, y-rotation. Plan and sprints — [`journal/planning.md`](journal/planning.md), [`journal/backlog/sprints/`](journal/backlog/sprints/).

## Packages

Bun workspace, `packages/*`:

- `lib` — pixel processing on raw RGBA arrays (zero-DOM), image I/O via `canvas`, video via ffmpeg
- `contract` — shared zod schemas: toast graph, ws messages, upload
- `server` — `Bun.serve`: `POST /api/images`, `/ws` (renders a toast graph in a worker thread), `GET /api/config`, `/healthz`; a second worker sweeps expired uploads and leftover frames; in prod also serves the web build
- `web` — Svelte + Vite SPA on `@xyflow/svelte`
- `toasts` — toasts: graph toasts (`toast2signac`, `toast3matisse`) and the `toast-1` CLI bake

## Run

Requires Bun; ffmpeg for video (`toast-1`, lib tests).

`bun install` reads `@iwwwanow/eslint-config` from GitHub Packages: export a classic PAT with
`read:packages` as `NODE_AUTH_TOKEN` (`.npmrc` already points the scope at the registry).

```bash
cp .env.example .env && docker compose up -d   # dev stack, ui on http://localhost:$WEB_PORT

# or without docker
bun install
bun run server:dev   # :3000
bun run web:dev      # vite, proxies /api + /ws to the server

bun run typecheck
bun run test
bun run toast-1      # example toast → baked/*.mp4
```

Prod — one image, one bun process (web build + `/api` + `/ws` + `/healthz`):

```bash
docker build --target test .   # what CI runs: typecheck + lint + tests
docker build -t xtc-toaster .  # runtime
docker run -p 3000:3000 xtc-toaster
```

Server env: `PORT`, `HOST`, `UPLOADS_DIR`, `UPLOADS_TTL_HOURS` (24), `UPLOADS_MAX_TOTAL_MB` (512), `RENDER_MAX_LAYERS` (4), `RENDER_MAX_FRAMES` (48), `RENDER_TIMEOUT_MS` (60000), `HEALTH_MAX_LAG_MS` (5000), `STATIC_DIR`.

Releases: push to `master` → CI → semantic-release (`feat` → minor, `fix` → patch) → `ghcr.io/iwwwanow/xtc-toaster:<version>`.

## lib

```ts
import { Composition, Color } from "@xtc-toaster/lib/domain";
import { imageFileToRawData, rawDataToImageFile } from "@xtc-toaster/lib/infrastructure";

const { data, width, height } = await imageFileToRawData("in.jpg");
const comp = new Composition(width, height);

comp.createBlankLayer().fill(Color.fromHex("#a4a4a4"));

const red = comp.createLayerFromPixelData(data);
red.selectBright({ value: 12, tolerance: 0.24 });
red.tint(Color.fromHex("#ff0000"));
red.blur({ radius: 4 });

await rawDataToImageFile(comp.render(), { width, height }, "out.png");
```

- **Layer** — select: `selectColor` / `selectVivid` / `selectBright` (hue / saturation / value mask), `channel` (isolate); color: `fill` / `tint` / `colorNoise` / `opacity`; effect: `blur`; move: `move` / `rotate` / `scale` / `skew` / `turn3d` / `corners` / `matrix`; `setBlendMode` (`normal`, `add`, `lch-hue`)
- **I/O** — `imageFileToRawData` / `rawDataToImageFile` (via `canvas`), `assembleVideo` / `loopVideoTo` (ffmpeg)

Decisions — layers, units, op behaviour: [`docs/specs/lib.spec.md`](docs/specs/lib.spec.md).

## Screens

The editor on `toast-3 matisse`: the whole graph with its render, a group node opened as its own graph, and the inside of a group.

<img src="assets/screenshots/screenshot-2026-12-13-230700.png" width="900" alt="the whole graph and its render" />

<img src="assets/screenshots/screenshot-2026-12-13-230716.png" width="900" alt="a group node opened as its own graph" />

<img src="assets/screenshots/screenshot-2026-12-13-230742.png" width="900" alt="inside a group: group input → select color → corners → move → opacity → group output" />

