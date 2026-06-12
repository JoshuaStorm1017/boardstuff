import { describe, it, expect } from "vitest";
import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("renders paragraphs and emphasis", () => {
    const out = renderMarkdown("Hello **bold** and *italic* and ~~gone~~.");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>italic</em>");
    expect(out).toContain("<del>gone</del>");
  });

  it("renders headings", () => {
    expect(renderMarkdown("# H1")).toContain("<h1>H1</h1>");
    expect(renderMarkdown("## H2")).toContain("<h2>H2</h2>");
    expect(renderMarkdown("### H3")).toContain("<h3>H3</h3>");
  });

  it("escapes raw HTML — XSS can never become live markup", () => {
    const out = renderMarkdown('<script>alert("x")</script>');
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;");
  });

  it("only links http(s)/mailto, drops javascript: urls", () => {
    expect(renderMarkdown("[ok](https://example.com)")).toContain('href="https://example.com"');
    const bad = renderMarkdown("[bad](javascript:alert(1))");
    expect(bad).not.toContain("href");
    expect(bad).toContain("bad");
  });

  it("renders fenced code blocks verbatim (escaped, no emphasis)", () => {
    const out = renderMarkdown("```\nconst a = '<b>*hi*</b>';\n```");
    expect(out).toContain("<pre><code>");
    expect(out).toContain("&lt;b&gt;*hi*&lt;/b&gt;");
    expect(out).not.toContain("<em>");
  });

  it("renders inline code without emphasis processing", () => {
    const out = renderMarkdown("use `*ptr*` here");
    expect(out).toContain("<code>*ptr*</code>");
    expect(out).not.toContain("<em>");
  });

  it("renders unordered, ordered and task lists", () => {
    const out = renderMarkdown("- one\n- two\n\n1. first\n2. second\n\n- [ ] todo\n- [x] done");
    expect(out.match(/<ul>/g)).toHaveLength(1);
    expect(out).toContain("<ol>");
    expect(out).toContain('class="md-tasks"');
    expect(out).toContain("md-task-done");
  });

  it("renders blockquotes and rules", () => {
    const out = renderMarkdown("> quoted\n\n---");
    expect(out).toContain("<blockquote>");
    expect(out).toContain("<hr/>");
  });

  it("handles empty input", () => {
    expect(renderMarkdown("")).toBe("");
  });
});
