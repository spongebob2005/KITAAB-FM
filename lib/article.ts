import "server-only";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { ApiError } from "./api";
import { MAX_FILE_BYTES } from "./config";
import { tidy } from "./text";

const PRIVATE = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) PRIVATE.addSubnet(net, bits, "ipv4");
PRIVATE.addAddress("::1", "ipv6");
PRIVATE.addAddress("::", "ipv6");
for (const [net, bits] of [["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const) PRIVATE.addSubnet(net, bits, "ipv6");

/** True for addresses inside a private network, which a pasted link must never reach. */
export function isPrivateAddress(ip: string): boolean {
  const mapped = ip.toLowerCase().match(/^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
  if (mapped) {
    const v4 = mapped[1] ?? [mapped[2], mapped[3]].flatMap((h) => [parseInt(h, 16) >> 8, parseInt(h, 16) & 255]).join(".");
    return PRIVATE.check(v4, "ipv4");
  }
  const family = isIP(ip);
  return family === 0 || PRIVATE.check(ip, family === 4 ? "ipv4" : "ipv6");
}

type Download = { body: Buffer; contentType: string; url: string };

/** Downloads a public https page. Connects to the exact address it checked, so DNS can't be swapped midway. */
async function download(link: string, redirects = 4): Promise<Download> {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new ApiError(400, "That doesn't look like a link. Paste the full address, starting with https://");
  }
  if (url.protocol !== "https:") throw new ApiError(400, "Only https links work.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const address = await lookup(host).catch(() => null);
  if (!address || isPrivateAddress(address.address)) throw new ApiError(400, "That address can't be reached.");

  const result = await new Promise<Download | { redirect: string }>((resolve, reject) => {
    const fail = (message: string) => reject(new ApiError(422, message));
    const req = request(
      url,
      {
        lookup: (_host, options, callback) =>
          options.all ? callback(null, [address]) : callback(null, address.address, address.family),
        headers: { "user-agent": "KitaabFM/1.0", accept: "text/html,application/pdf,text/plain" },
        signal: AbortSignal.timeout(20_000),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          const next = URL.parse(res.headers.location, url);
          return next ? resolve({ redirect: next.href }) : fail("That link leads nowhere. Try pasting the text instead.");
        }
        if (status !== 200) {
          res.destroy();
          return fail(`That page answered with an error (${status}). Try pasting the text instead.`);
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_FILE_BYTES) {
            res.destroy();
            fail("That file is over 20 MB.");
          } else chunks.push(chunk);
        });
        res.on("end", () => resolve({ body: Buffer.concat(chunks), contentType: res.headers["content-type"] ?? "", url: url.href }));
        res.on("error", () => fail("The page stopped loading. Try again."));
      },
    );
    req.on("error", () => fail("That page couldn't be reached. Check the link, or paste the text instead."));
    req.end();
  });
  if (!("redirect" in result)) return result;
  if (redirects === 0) throw new ApiError(422, "That link redirects too many times.");
  return download(result.redirect, redirects - 1);
}

export type Article = { kind: "pdf"; body: Buffer; title: string } | { kind: "text"; title: string; text: string };

/** Fetches a link and keeps only the article: no menus, ads or comments. */
export async function fetchArticle(link: string): Promise<Article> {
  const { body, contentType, url } = await download(link);
  const name = readable(new URL(url).pathname.split("/").at(-1) || new URL(url).hostname);
  if (contentType.includes("pdf") || body.subarray(0, 5).toString() === "%PDF-") {
    return { kind: "pdf", body, title: name.replace(/\.pdf$/i, "") };
  }
  if (contentType.includes("text/plain")) return { kind: "text", title: name, text: tidy(body.toString("utf8")) };
  if (!contentType.includes("html")) throw new ApiError(415, "That link isn't a web page or a PDF.");

  const { document } = parseHTML(body.toString("utf8"));
  const pageTitle = document.title;
  const article = new Readability(document as unknown as Document).parse();
  const text = article?.content ? htmlToText(article.content) : "";
  return { kind: "text", title: article?.title || pageTitle || name, text };
}

/** Some sites use a stray % in their addresses. */
const readable = (part: string) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

/** Keeps paragraph breaks, which plain textContent would lose. */
export function htmlToText(html: string): string {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  for (const el of document.querySelectorAll("script, style, figure, nav, sup.reference")) el.remove();
  const blocks = [...document.querySelectorAll("h1, h2, h3, h4, p, li, pre, blockquote, tr")].filter(
    (el) => !el.querySelector("p, li, pre, blockquote, tr"),
  );
  return tidy(
    blocks
      .map((el) => {
        const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        return text && /^H\d$/.test(el.tagName) ? `## ${text}` : text;
      })
      .filter(Boolean)
      .join("\n\n"),
  );
}
