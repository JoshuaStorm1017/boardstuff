/**
 * Tiny, dependency-free markdown renderer for card descriptions.
 *
 * Supports: headings (#–###), paragraphs, **bold**, *italic*, ~~strike~~,
 * `inline code`, fenced code blocks, [links](url), unordered/ordered lists,
 * task lists (- [ ] / - [x]), > blockquotes, and --- rules.
 *
 * All input is HTML-escaped FIRST, so raw HTML in a description can never
 * become live markup. Links only get an href for http(s) and mailto URLs.
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
  return null;
}

/** Inline spans: code first (protects its contents), then links, then emphasis. */
function renderInline(escaped: string): string {
  // Inline code — stash so emphasis doesn't run inside it.
  const stash: string[] = [];
  let out = escaped.replace(/`([^`]+)`/g, (_m, code: string) => {
    stash.push(`<code>${code}</code>`);
    return `\u0000${stash.length - 1}\u0000`;
  });

  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const href = safeHref(url);
    if (!href) return text;
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });

  // Bold, italic, strikethrough (bold before italic so ** wins over *).
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  // Restore stashed code spans.
  out = out.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => stash[Number(i)]);
  return out;
}

export function renderMarkdown(src: string): string {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;

  const closeable = { ul: false, ol: false, quote: false };
  const closeBlocks = () => {
    if (closeable.ul) { html.push("</ul>"); closeable.ul = false; }
    if (closeable.ol) { html.push("</ol>"); closeable.ol = false; }
    if (closeable.quote) { html.push("</blockquote>"); closeable.quote = false; }
  };

  while (i < lines.length) {
    const raw = lines[i];

    // Fenced code block
    if (/^```/.test(raw)) {
      closeBlocks();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(escapeHtml(lines[i]));
        i++;
      }
      i++; // skip closing fence (or EOF)
      html.push(`<pre><code>${buf.join("\n")}</code></pre>`);
      continue;
    }

    const line = escapeHtml(raw);

    // Blank line
    if (/^\s*$/.test(line)) {
      closeBlocks();
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(raw.trim())) {
      closeBlocks();
      html.push("<hr/>");
      i++;
      continue;
    }

    // Headings
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      closeBlocks();
      const level = h[1].length;
      html.push(`<h${level}>${renderInline(h[2])}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    const q = /^&gt;\s?(.*)$/.exec(line);
    if (q) {
      if (closeable.ul) { html.push("</ul>"); closeable.ul = false; }
      if (closeable.ol) { html.push("</ol>"); closeable.ol = false; }
      if (!closeable.quote) { html.push("<blockquote>"); closeable.quote = true; }
      html.push(`<p>${renderInline(q[1])}</p>`);
      i++;
      continue;
    }

    // Task list item
    const task = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(line);
    if (task) {
      if (closeable.ol) { html.push("</ol>"); closeable.ol = false; }
      if (closeable.quote) { html.push("</blockquote>"); closeable.quote = false; }
      if (!closeable.ul) { html.push('<ul class="md-tasks">'); closeable.ul = true; }
      const checked = task[1].toLowerCase() === "x";
      html.push(
        `<li class="md-task${checked ? " md-task-done" : ""}"><span class="md-checkbox" aria-hidden="true">${checked ? "✓" : ""}</span>${renderInline(task[2])}</li>`
      );
      i++;
      continue;
    }

    // Unordered list item
    const ul = /^\s*[-*]\s+(.*)$/.exec(line);
    if (ul) {
      if (closeable.ol) { html.push("</ol>"); closeable.ol = false; }
      if (closeable.quote) { html.push("</blockquote>"); closeable.quote = false; }
      if (!closeable.ul) { html.push("<ul>"); closeable.ul = true; }
      html.push(`<li>${renderInline(ul[1])}</li>`);
      i++;
      continue;
    }

    // Ordered list item
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ol) {
      if (closeable.ul) { html.push("</ul>"); closeable.ul = false; }
      if (closeable.quote) { html.push("</blockquote>"); closeable.quote = false; }
      if (!closeable.ol) { html.push("<ol>"); closeable.ol = true; }
      html.push(`<li>${renderInline(ol[1])}</li>`);
      i++;
      continue;
    }

    // Paragraph
    closeBlocks();
    html.push(`<p>${renderInline(line)}</p>`);
    i++;
  }

  closeBlocks();
  return html.join("\n");
}
