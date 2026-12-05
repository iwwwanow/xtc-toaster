// The composition root (stage 6): what implements the ports, the toast the editor opens with, and the store built on top.
// entrypoints only mount the page and run the debug bits — nothing else picks an adapter.
import { toast2signac } from "@xtc-toaster/toasts";
import { LoadEditorUseCase, toFlow } from "./application";
import {
  BrowserFileDownloadRepository,
  HttpImageUploadRepository,
  InMemoryEditorRepository,
  InMemoryHistoryRepository,
  LocalStoragePersistRepository,
  WsRenderSocketRepository,
  wsUrl,
} from "./infrastructure";
import { Session } from "./presentation";

export function composeSession(): Session {
  // the editor as it was before the reload, else the default toast. The repositories share the toast: a history step is
  // a whole state of it
  const persist = new LocalStoragePersistRepository();
  const initial = new LoadEditorUseCase(persist).execute() ?? toFlow(toast2signac);
  const flow = {
    nodes: initial.nodes,
    edges: initial.edges,
    groups: initial.groups ?? [],
    export: initial.export ?? {},
  };
  return new Session({
    repository: new InMemoryEditorRepository(flow),
    history: new InMemoryHistoryRepository(flow),
    persist,
    upload: new HttpImageUploadRepository(),
    socket: new WsRenderSocketRepository(wsUrl(location)),
    download: new BrowserFileDownloadRepository(),
  });
}
