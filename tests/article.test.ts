import { describe, expect, it } from "vitest";
import { htmlToText, isPrivateAddress } from "@/lib/article";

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
