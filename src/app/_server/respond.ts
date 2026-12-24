import { randomUUID } from 'node:crypto';

export interface ApiError {
  code: string;
  /** Plain words for the user: what happened and what to do next. */
  message: string;
  requestId: string;
  details?: unknown;
}

export class ApiProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/**
 * Runs a route and turns any failure into a stable code, a plain message and a request id. Only the
 * id, the route, the time taken and the code are logged, never document text, names or amounts.
 */
export async function respond(
  route: string,
  work: (requestId: string) => unknown,
): Promise<Response> {
  const requestId = randomUUID();
  const started = performance.now();
  const headers = { 'x-request-id': requestId, 'cache-control': 'no-store' };
  const log = (status: number, code: string) => {
    const ms = Math.round(performance.now() - started);
    console.info(JSON.stringify({ requestId, route, status, code, ms }));
  };
  try {
    const body = await work(requestId);
    log(200, 'ok');
    return Response.json(body, { headers });
  } catch (error) {
    const known =
      error instanceof ApiProblem
        ? error
        : new ApiProblem(500, 'unexpected', 'Something went wrong on our side. Please try again.');
    log(known.status, known.code);
    const body: ApiError = { code: known.code, message: known.message, requestId };
    if (known.details !== undefined) body.details = known.details;
    return Response.json(body, { status: known.status, headers });
  }
}

/** Reads a JSON body, refusing anything far larger than a real claim. */
export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 500_000) {
    throw new ApiProblem(400, 'invalid-request', 'This claim is too large to check.');
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiProblem(400, 'invalid-request', 'The request could not be read.');
  }
}
