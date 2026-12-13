import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type Koa from "koa";

export interface IReply {
  status: number;
  type: string;
  headers: Headers;
  text: string;
}

/**
 * Starts the app on a free port, sends one request, closes the server and
 * returns what came back. Gives up after one second.
 */
export const request = async (
  app: Koa,
  path: string,
  init?: RequestInit,
): Promise<IReply> => {
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      ...init,
      signal: AbortSignal.timeout(1000),
    });
    return {
      status: res.status,
      type: res.headers.get("content-type") ?? "",
      headers: res.headers,
      text: await res.text(),
    };
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
};
