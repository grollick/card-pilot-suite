/// <reference types="npm:@types/react@18.3.1" />
import * as React from "npm:react@18.3.1";
import { renderAsync } from "npm:@react-email/components@0.0.22";
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { htmlToReact, htmlToText, safeLink } from "./html-to-react.ts";
import { template } from "./pro-message.tsx";
import { cleanFromName } from "./send-email.ts";

const render = (html: string) =>
  renderAsync(React.createElement(template.component, { subject: "Hi", html, senderName: "Example Plumbing Co" }));

Deno.test("a pro's message keeps plain formatting and safe links", async () => {
  const out = await render('<p style="color:#333;position:fixed">Hi Sam,</p><p>I can come <b>Thursday</b>. <a href="https://guzzl.pro/mike">my card</a></p>');
  assert(out.includes("Hi Sam,"));
  assert(out.includes("<b>Thursday</b>"));
  assert(out.includes('href="https://guzzl.pro/mike"'));
  assert(out.includes("color:#333"));
  assert(!out.includes("position"));
  assert(out.includes("Example Plumbing Co"));
});

Deno.test("scripts, handlers, forms and odd links never reach the inbox", async () => {
  const out = await render('<p onclick="x()">Hello</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><form action="https://evil.example"><input name="pw"></form><img src="data:image/png;base64,AAAA"><iframe src="https://evil.example"></iframe><p style="background:url(https://evil.example/x.png)">t</p>');
  for (const banned of ["<script", "alert(1)", "javascript:", "onclick", "<form", "<input", "<iframe", "data:image", "evil.example"]) {
    assert(!out.includes(banned), `${banned} got through`);
  }
  assert(out.includes("Hello"));
  assert(out.includes("bad"));
});

Deno.test("text that looks like markup is shown as text", async () => {
  const out = await render("<p>5 &lt; 6 and &lt;b&gt;not bold&lt;/b&gt;</p>");
  assert(out.includes("&lt;b&gt;not bold"));
});

Deno.test("helpers", () => {
  assertEquals(htmlToReact("").length, 0);
  assertEquals(htmlToText("<p>Hi <b>Sam</b></p><style>p{}</style>"), "Hi Sam");
  assertEquals(safeLink("mailto:a@example.com"), "mailto:a@example.com");
  assertEquals(safeLink(" JavaScript:alert(1)"), null);
  assertEquals(template.subject({ subject: "Quote\r\nBcc: x@example.com" }), "Quote Bcc: x@example.com");
});

Deno.test("the sender name cannot smuggle an address or a second header", () => {
  assertEquals(cleanFromName('Mike "The Pipe" <ceo@bank.example>\r\nBcc: x@example.com'), "Mike The Pipe ceo bank.example Bcc x example.com");
  assertEquals(cleanFromName("Mike's Plumbing & Heating via guzzl.pro"), "Mike's Plumbing & Heating via guzzl.pro");
  assertEquals(cleanFromName(null), "");
});
