import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { openHop, type Request } from "../../cli/hop";

/** A stand-in for https.request: no network. */
function fake(statusCode: number, headers: Record<string, string>, body: string): Request {
  return ((_url: string, _options: unknown, onResponse: (res: unknown) => void) => {
    const req = Object.assign(new EventEmitter(), {
      destroy: () => undefined,
      end: () => {
        const res = Object.assign(new PassThrough(), { statusCode, headers });
        res.end(body);
        onResponse(res);
      },
    });
    return req;
  }) as unknown as Request;
}

const signal = new AbortController().signal;

describe("one request", () => {
  it("gives back a redirect without following it", async () => {
    const hop = await openHop("https://a.test/x", signal, fake(302, { location: "/y" }, ""));
    expect(hop).toMatchObject({ status: 302, location: "/y" });
  });

  it("streams the body", async () => {
    const hop = await openHop("https://a.test/x", signal, fake(200, { "content-length": "3" }, "abc"));
    const parts: Uint8Array[] = [];
    for await (const part of hop.body) parts.push(part);
    expect(Buffer.concat(parts).toString()).toBe("abc");
    expect(hop.headers["content-length"]).toBe("3");
  });
});
