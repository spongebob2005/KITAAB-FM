import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { fetchArticle, htmlToText, isPrivateAddress } from "@/lib/article";

type Reply = { status: number; headers: Record<string, string>; body?: string };
const replies = vi.hoisted(() => [] as Reply[]);
vi.mock("node:dns/promises", () => ({ lookup: async () => ({ address: "93.184.216.34", family: 4 }) }));
vi.mock("node:https", () => ({
  request: (_url: URL, _options: unknown, onResponse: (res: unknown) => void) => {
    const { status, headers, body = "" } = replies.shift()!;
    const res = Object.assign(new EventEmitter(), { statusCode: status, headers, destroy() {} });
    const end = () =>
      setImmediate(() => {
        onResponse(res);
        res.emit("data", Buffer.from(body));
        res.emit("end");
      });
    return Object.assign(new EventEmitter(), { end });
  },
}));

describe("isPrivateAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.0.102", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "not-an-ip"])("blocks %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });
  it.each(["93.184.216.34", "172.32.0.1", "2606:4700::1111", "::ffff:8.8.8.8"])("allows %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(false);
  });
});

it("htmlToText keeps paragraphs and headings, and drops scripts", () => {
  expect(htmlToText("<h2>Keys</h2><p>One <b>fact</b>.</p><script>x()</script><ul><li>a</li><li>b</li></ul>")).toBe("## Keys\n\nOne fact.\n\na\n\nb");
});

describe("fetchArticle", () => {
  it("explains a redirect to a broken address instead of crashing the server", async () => {
    replies.push({ status: 302, headers: { location: "https://[broken" } });
    await expect(fetchArticle("https://example.com/a")).rejects.toThrow("That link leads nowhere");
  });
  it("follows a good redirect, and copes with a stray % in the address", async () => {
    replies.push({ status: 301, headers: { location: "/100%-%E0%A4%A" } });
    replies.push({ status: 200, headers: { "content-type": "text/plain" }, body: "Hello" });
    expect(await fetchArticle("https://example.com/a")).toEqual({ kind: "text", title: "100%-%E0%A4%A", text: "Hello" });
  });
});
