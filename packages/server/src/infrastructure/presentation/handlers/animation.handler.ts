import type { BunRequest } from "bun";
import type { FindAnimationUseCase } from "../../../application";
import { notFound } from "../utils";

// GET /api/animations/:name — the clip's bytes and content type come from the use case as they are; the name is
// the last part of the url of an animation-rendered message.
export const createAnimationHandler =
  (findAnimation: FindAnimationUseCase) =>
  async (req: BunRequest<"/api/animations/:name">): Promise<Response> => {
    const found = await findAnimation.execute(req.params.name);
    return found ? new Response(found.body, { headers: { "content-type": found.contentType } }) : notFound();
  };
