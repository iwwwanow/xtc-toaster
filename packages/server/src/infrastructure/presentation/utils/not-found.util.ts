// every incoming adapter answers a miss the same way: a bare 404, and a new Response per request — a body is read once
export const notFound = (): Response => new Response("not found", { status: 404 });
