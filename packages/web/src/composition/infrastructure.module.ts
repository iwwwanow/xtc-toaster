// The infrastructure module: every concrete adapter and repository of the browser side. Nothing outside composition/
// constructs these — the rest of the app sees the ports (arch-bnd-05).
import type {
  EditorRepository,
  FileDownloadPort,
  FlowRoot,
  HistoryRepository,
  ImageUploadPort,
  PersistRepository,
  RenderSocketPort,
} from "../application";
import {
  BrowserFileDownloadAdapter,
  HttpImageUploadAdapter,
  InMemoryEditorRepository,
  InMemoryHistoryRepository,
  LocalStoragePersistRepository,
  WsRenderSocketAdapter,
  wsUrl,
} from "../infrastructure";

export interface InfrastructureModule {
  persist: PersistRepository;
  upload: ImageUploadPort;
  socket: RenderSocketPort;
  download: FileDownloadPort;
  // the repositories share the toast: a history step is a whole state of it
  editor(flow: FlowRoot): EditorRepository;
  history(flow: FlowRoot): HistoryRepository;
}

type LocationLike = Pick<Location, "protocol" | "host">;

export function buildInfrastructure(location: LocationLike = window.location): InfrastructureModule {
  return {
    persist: new LocalStoragePersistRepository(),
    upload: new HttpImageUploadAdapter(),
    socket: new WsRenderSocketAdapter(wsUrl(location)),
    download: new BrowserFileDownloadAdapter(),
    editor: (flow) => new InMemoryEditorRepository(flow),
    history: (flow) => new InMemoryHistoryRepository(flow),
  };
}
