import { getContext, setContext } from "svelte";
import type { Session } from "./editor.store.svelte";

// The store goes down as a prop to the editor (`<WorkspaceLayout {session}>` → `<Editor {session}>`); below that xyflow
// mounts the node and edge components itself — `nodeTypes` / `edgeTypes` take components, not props, so the same session
// goes down as context (stage 6). UI state only: the toast belongs to the repository.
const SESSION = Symbol("editor-session");

export function setEditorSession(session: Session) {
  setContext(SESSION, session);
}

// called while a component is set up — top level of its `<script>`
export function getEditorSession(): Session {
  const session = getContext<Session | undefined>(SESSION);
  if (!session) throw new Error("no editor session in context — is the component inside Editor?");
  return session;
}
