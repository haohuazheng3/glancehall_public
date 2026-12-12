// The four publishing gates, automated: every blog post must anchor to the core product, keep its
// content-type contract, carry zero internal notes or placeholders, and deliver what its title promises
// in a form the reader can act on. Deploy cancels itself when this fails.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const ROOT = process.cwd();
const BLOG = path.join(ROOT, "content", "blog");
const HUBS = path.join(ROOT, "content", "hubs");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "catalog.json"), "utf8"));
// GATE_DRAFTS=1 also checks drafts, treating every brief in tasks/ (including unpublished ones) as known.
const DRAFTS = process.env.GATE_DRAFTS === "1";
const allTaskJson = fs.readdirSync(path.join(ROOT, "tasks")).filter((d) => fs.existsSync(path.join(ROOT, "tasks", d, "task.json"))).map((d) => JSON.parse(fs.readFileSync(path.join(ROOT, "tasks", d, "task.json"), "utf8")));
const taskSlugs = new Set(DRAFTS ? allTaskJson.map((t) => t.slug) : catalog.tasks.map((t) => t.slug));
const modelKeys = new Set(catalog.models.map((m) => m.key));
const pairs = new Set();
for (let i = 0; i < catalog.models.length; i++) for (let j = i + 1; j < catalog.models.length; j++) pairs.add(`${catalog.models[i].key}-vs-${catalog.models[j].key}`);
const categories = ["head-to-head", "best-ai-for", "can-ai-build", "model-reviews", "coding-agents", "testing", "cost-and-limits", "build-data", "quality"];
const staticRoutes = new Set(["/", "/tasks", "/models", "/compare", "/methodology", "/about", "/faq", "/contact", "/privacy", "/terms", "/blog", "/llms.txt", "/data/glancehall-build-ledger.csv", "/data/glancehall-build-ledger.json", "/data/glancehall-ui-audit.csv", "/data/glancehall-ui-audit.json", ...categories.map((c) => `/blog/${c}`)]);

const posts = [];
for (const c of categories) {
  const dir = path.join(BLOG, c);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".mdx"))) {
    const raw = fs.readFileSync(path.join(dir, f), "utf8");
    const { data, content } = matter(raw);
    if (data.draft && !DRAFTS) continue; // held back until its builds are published
    posts.push({ file: `${c}/${f}`, slug: f.replace(/\.mdx$/, ""), category: c, data, content, raw });
  }
}
const postSlugs = new Set(posts.map((p) => `/blog/${p.category}/${p.slug}`));

function words(body) {
  const text = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>|`-]+/g, " ");
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

// Gate 3: internal notes and placeholders never ship (any CJK text inside an English page counts too).
// "spec" alone is ordinary developer English (a product spec); only references to our internal writing spec are leaks.
const PLACEHOLDER = /\b(TODO|TBD|FIXME|XXX|lorem|ipsum)\b|\[待|待补|待确认|占位|内部|备注|注：以下|示例数据|\b(?:v3|aeo|seo|writing|content|page) spec\b|\bspec(?:-v3| v3)\b|\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u;

function internalLinkOk(href) {
  const clean = href.split("#")[0].split("?")[0].replace(/\/$/, "") || "/";
  if (staticRoutes.has(clean) || postSlugs.has(clean)) return true;
  let m;
  if ((m = /^\/tasks\/([a-z0-9-]+)$/.exec(clean))) return taskSlugs.has(m[1]);
  if ((m = /^\/models\/([a-z0-9-]+)$/.exec(clean))) return modelKeys.has(m[1]);
  if ((m = /^\/compare\/([a-z0-9-]+)$/.exec(clean))) return pairs.has(m[1]);
  if ((m = /^\/play\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(clean))) {
    if (DRAFTS) return taskSlugs.has(m[1]) && modelKeys.has(m[2]);
    const t = catalog.tasks.find((x) => x.slug === m[1]);
    return Boolean(t && t.runs[m[2]] && t.runs[m[2]].status === "ok");
  }
  if (/^\/blog\/[a-z-]+\/page\/\d+$/.test(clean)) return true;
  return false;
}


// Shared by both contracts: no internal notes, every internal link and embed resolves.
function commonChecks(p, check) {
  const where = p.file;
  const d = p.data;
  const hit = PLACEHOLDER.exec(p.raw);
  check(!hit, `${where}: placeholder or internal note found: "${hit && hit[0]}"`);
  for (const m of p.content.matchAll(/\]\((\/[^)\s]*)\)/g)) check(internalLinkOk(m[1]), `${where}: broken internal link ${m[1]}`);
  for (const m of p.content.matchAll(/href="(\/[^"]*)"/g)) check(internalLinkOk(m[1]), `${where}: broken internal href ${m[1]}`);
  for (const m of p.content.matchAll(/<(BuildStage|Duel|BlindCta|TaskFacts|PromptOf|OpenBuild)\b[^>]*\btask="([^"]+)"/g)) check(taskSlugs.has(m[2]), `${where}: unknown task ${m[2]}`);
  for (const m of p.content.matchAll(/<(ModelGrid|ModelFacts|OpenBuild)\b[^>]*\bmodel="([^"]+)"/g)) check(modelKeys.has(m[2]), `${where}: unknown model ${m[2]}`);
  for (const m of p.content.matchAll(/\b(a|b|models)="([^"]+)"/g)) for (const k of m[2].split(",")) check(modelKeys.has(k.trim()), `${where}: unknown model ${k}`);
  // Related slugs may point at posts still being written; the page skips any that are not published yet.
  for (const r of d.related || []) check(/^[a-z0-9-]+$/.test(r), `${where}: bad related slug ${r}`);
}

// AEO v3 contract (aeo: 3). Mirrors the publishing gates: the question is the H1, the title and slug carry the
// primary fan-out phrase, a 40–80 word answer block with no links, 3–5 takeaways, every fan-out phrase lands
// in a heading or FAQ, 2–5 FAQs, a recommendation page says who it is and is not for.
const STOP = new Set(["a", "an", "the", "to", "of", "for", "in", "on", "with", "and", "or", "is", "it", "do", "does", "can", "you", "your", "i", "my", "what", "which", "how", "vs", "2026", "ai"]);
const toks = (x) => String(x).toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9.]+/).map((w) => w.replace(/^\.+|\.+$/g, "")).filter(Boolean);
const sig = (x) => toks(x).filter((w) => !STOP.has(w));
// A dotted token such as "three.js" also counts as its parts ("three", "js").
const cover = (need, have) => { const n = sig(need); if (!n.length) return 1; const h = new Set(toks(have).flatMap((w) => (w.includes(".") ? [w, ...w.split(".")] : [w]))); return n.filter((w) => h.has(w)).length / n.length; };

function v3Problems(p) {
  const d = p.data;
  const out = [];
  const req = ["title", "h1", "description", "answer", "takeaways", "faq", "published", "updated", "keywords", "fanout"];
  for (const k of req) if (d[k] == null || d[k] === "") out.push(`missing ${k}`);
  if (out.length) return out;
  const fan = d.fanout.map(String);
  const primary = fan.filter((f) => f.startsWith("*")).map((f) => f.slice(1));
  if (fan.length < 3 || fan.length > 8) out.push(`fan-out needs 3–8 entries (${fan.length})`);
  if (primary.length < 1 || primary.length > 2) out.push(`fan-out needs 1–2 primary (*) entries`);
  const kw = new Set(d.keywords.map((k) => String(k).toLowerCase()));
  for (const f of fan) if (!kw.has(f.replace(/^\*/, "").toLowerCase())) out.push(`keywords must list fan-out "${f}"`);
  if (d.title.length < 20 || d.title.length > 72) out.push(`title length ${d.title.length} (20–72; the brand is appended)`);
  const head = toks(d.title).slice(0, 9).join(" ");
  if (!primary.some((f) => cover(f, head) >= 0.7)) out.push(`title must open with the primary fan-out phrase`);
  if (!primary.some((f) => cover(f, p.slug.replace(/-/g, " ")) >= 0.6)) out.push(`slug must carry the primary fan-out phrase`);
  if (!primary.some((f) => cover(f, d.description) >= 0.6)) out.push(`description must contain the primary fan-out phrase`);
  if (d.description.length < 70 || d.description.length > 200) out.push(`description length ${d.description.length}`);
  if (!/\?/.test(d.h1)) out.push(`H1 should be the reader's question`);
  const aw = words(d.answer);
  if (aw < 40 || aw > 80) out.push(`answer block is ${aw} words (40–80)`);
  if (/\]\(|https?:\/\//.test(d.answer)) out.push(`answer block must not link out`);
  if (!Array.isArray(d.takeaways) || d.takeaways.length < 3 || d.takeaways.length > 5) out.push(`3–5 takeaways`);
  else for (const t of d.takeaways) { if (words(t) < 6) out.push(`takeaway too thin: "${t}"`); if (d.answer.includes(t)) out.push(`takeaway repeats the answer block`); }
  if (!Array.isArray(d.faq) || d.faq.length < 2 || d.faq.length > 5) out.push(`FAQ must have 2–5 items`);
  else for (const f of d.faq) if (!f.q || !f.a || f.a.length < 40) out.push(`FAQ answers need substance`);
  const heads = [...p.content.matchAll(/^#{2,3}\s+(.+)$/gm)].map((m) => m[1]).concat((d.faq || []).map((f) => f.q));
  for (const f of fan.filter((x) => !x.startsWith("*"))) if (!heads.some((h) => cover(f, h) >= 0.6)) out.push(`fan-out "${f}" has no heading or FAQ that carries it`);
  const h2 = (p.content.match(/^## /gm) || []).length;
  if (h2 < 3) out.push(`needs at least 3 H2 sections (${h2})`);
  const n = words(p.content);
  if (n < 450) out.push(`body is ${n} words; check for missing fan-out answers or facts`);
  if (/<Verdict\b/.test(p.content)) out.push(`no conclusion card: the answer block says it once`);
  if ((p.content.match(/<Figure\b/g) || []).length + (d.cover ? 1 : 0) > 1) out.push(`at most one image`);
  if (!/<(BuildStage|Duel|ModelGrid|BlindCta|TaskFacts|ModelFacts|ModelSummary|CostTable|OpenBuild|LedgerTable)\b|\]\(\/(tasks|models|play|compare)\//.test(p.content)) out.push(`must lead the reader to the builds`);
  if (d.decision && !heads.some((h) => /who .*\b(for|should|skip)\b|not for/i.test(h))) out.push(`decision page needs a who-it's-for / not-for section`);
  return out;
}

test("blog posts: frontmatter, contract, placeholders, links, embeds", () => {
  const problems = [];
  const check = (ok, msg) => { if (!ok) problems.push(msg); };
  const titles = new Set();
  const descriptions = new Set();
  for (const p of posts) {
    const d = p.data;
    const where = p.file;
    if (Number(d.aeo) === 3) {
      check(!titles.has(d.title), `${where}: duplicate title`);
      titles.add(d.title);
      check(!descriptions.has(d.description), `${where}: duplicate description`);
      descriptions.add(d.description);
      for (const msg of v3Problems(p)) problems.push(`${where}: ${msg}`);
      commonChecks(p, check);
      continue;
    }
    for (const k of ["title", "description", "published", "level", "keywords", "faq", "cover", "coverAlt", "coverCredit"]) check(d[k] != null && d[k] !== "", `${where}: missing ${k}`);
    check(["A", "B"].includes(d.level), `${where}: level must be A or B`);
    check(d.title.length <= 110 && d.title.length >= 20, `${where}: title length ${d.title.length}`);
    check(d.description.length >= 70 && d.description.length <= 200, `${where}: description length ${d.description.length}`);
    check(!titles.has(d.title), `${where}: duplicate title`);
    titles.add(d.title);
    check(!descriptions.has(d.description), `${where}: duplicate description`);
    descriptions.add(d.description);
    check(Array.isArray(d.keywords) && d.keywords.length >= 2 && d.keywords.length <= 8, `${where}: 2–8 keywords`);
    check(Array.isArray(d.faq) && d.faq.length >= 3 && d.faq.length <= 5, `${where}: FAQ must have 3–5 items`);
    for (const f of d.faq) check(f.q && f.a && f.a.length >= 40, `${where}: FAQ answers need substance`);
    check(/^https:\/\//.test(d.cover) && d.coverCredit.name && /^https:\/\//.test(d.coverCredit.url), `${where}: cover with Pexels credit`);
    const pub = d.published instanceof Date ? d.published.toISOString().slice(0, 10) : String(d.published);
    check(/^\d{4}-\d{2}-\d{2}$/.test(pub), `${where}: published date`);

    // Content-type contract: tool-first A pages are 300–800 words, B pages 1200–1500.
    const n = words(p.content);
    if (d.level === "A") check(n >= 300 && n <= 800, `${where}: A-level body is ${n} words (300–800)`);
    else check(n >= 1200 && n <= 1500, `${where}: B-level body is ${n} words (1200–1500)`);

    // Structure: Answer-First sections and a conclusion card on B pages.
    const h2 = (p.content.match(/^## /gm) || []).length;
    check(h2 >= 3, `${where}: needs at least 3 H2 sections (${h2})`);
    if (d.level === "B") {
      check(/^\s*<Verdict\b/.test(p.content), `${where}: B-level page must open with a <Verdict> card`);
      check(/<TableOfContents\s*\/>/.test(p.content), `${where}: B-level page needs <TableOfContents />`);
    } else {
      const firstBlock = p.content.split(/\n\s*\n/).slice(0, 3).join("\n");
      check(/<(BuildStage|Duel|ModelGrid|BlindCta|TaskFacts|ModelFacts|ModelSummary)\b/.test(firstBlock), `${where}: A-level page must put the tool in the first screen (within the first two paragraphs)`);
    }

    // Anchor to the product: an embedded build or blind-test entry, plus 2–3 photos.
    check(/<(BuildStage|Duel|ModelGrid|BlindCta|TaskFacts|ModelFacts|ModelSummary)\b/.test(p.content), `${where}: must embed the core tool`);
    const figures = (p.content.match(/<Figure\b/g) || []).length + 1; // + cover
    check(figures >= 2 && figures <= 3, `${where}: ${figures} images incl. cover (2–3)`);

    // Evidence: a sourced data point every 150–200 words → at least floor(words/200) external sources + build links.
    const external = new Set(p.content.match(/https?:\/\/[^\s)"'<>]+/g) || []);
    const internal = (p.content.match(/\]\(\/[^)]*\)/g) || []).length + (p.content.match(/<(BuildStage|Duel|ModelGrid|BlindCta|OpenBuild)\b/g) || []).length;
    check(external.size + Math.min(internal, 3) >= Math.floor(n / 200), `${where}: ${external.size} external sources for ${n} words`);
    check(internal >= 2, `${where}: at least two internal links/embeds`);

    commonChecks(p, check);
  }
  assert.deepEqual(problems, [], `\n${problems.join("\n")}`);
});

test("hubs: every category has an introduction without placeholders", () => {
  if (!posts.length) return;
  for (const c of categories) {
    if (!posts.some((p) => p.category === c)) continue;
    const f = path.join(HUBS, `${c}.mdx`);
    assert.ok(fs.existsSync(f), `hub intro missing: content/hubs/${c}.mdx`);
    const raw = fs.readFileSync(f, "utf8");
    const { content } = matter(raw);
    const n = words(content);
    assert.ok(n >= 150, `hub ${c}: intro is ${n} words, needs ≥150`);
    const hit = PLACEHOLDER.exec(raw);
    assert.ok(!hit, `hub ${c}: placeholder found: "${hit && hit[0]}"`);
    for (const m of content.matchAll(/\]\((\/[^)\s]*)\)/g)) assert.ok(internalLinkOk(m[1]), `hub ${c}: broken internal link ${m[1]}`);
  }
});

test("one intent per page: no two posts bind the same primary keyword", () => {
  const seen = new Map();
  for (const p of posts) {
    for (const k of p.data.keywords || []) {
      const key = String(k).toLowerCase();
      assert.ok(!seen.has(key), `${p.file} and ${seen.get(key)} both bind "${key}"`);
      seen.set(key, p.file);
    }
  }
});
