// Rebuilds README.md (the GitHub profile page) from the website's public data, so the profile always
// says what brok3nbydesign.com says. Runs every day from .github/workflows/sync-profile.yml, or by hand:
//   node scripts/build-readme.mjs
// Reads only public files from the live site; needs no keys. Text that isn't on the website lives in
// the INTRO and OUTRO blocks below.
import fs from "node:fs";

const SITE = "https://brok3nbydesign.com";
const get = async (f) => {
  const r = await fetch(`${SITE}/data/${f}?t=${Date.now()}`);
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return r.json();
};
const [{ projects }, copy, { updates }, workshop] = await Promise.all([
  get("projects.json"), get("site_copy.json"), get("updates.json"),
  get("workshop.json").catch(() => ({ tools: [] })),
]);
const L = copy.links;
const byId = (id) => projects.find((p) => p.id === id);
const url = (id) => `${SITE}${id === "wrfm" ? "/games/wrfm" : id === "graffiti" ? "/graffiti" : `/games/${id}`}`;
const link = (p) => `[${p.title}](${url(p.id)})`;
const ORDER = ["glass-and-fortune", "by-order-of-the-bench", "the-relative", "bid-and-buried", "speck", "pocket-wilds", "doqi", "under-the-radar"];
const sorted = (list) => list.sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99);
const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
// (a hook the description already says, like The Relative's, is shown once)
const line = (p) => {
  const dup = p.description.toLowerCase().includes(p.hook.toLowerCase().replace(/\.$/, ""));
  return `- ${link(p)} — ${dup || p.secret ? "" : `*${p.hook}* `}${p.secret ? `*${p.hook}*` : p.description}`;
};

const out = ["wrfm", "graffiti", "boundary"].map(byId).filter(Boolean);
const bench = sorted(projects.filter((p) => p.shelf === "workbench"));
const shelf = sorted(projects.filter((p) => p.shelf === "shelf"));
const tools = workshop.tools || [];

// Studio Updates: the newest 7 days, newest first (secret games keep their vague line, as on the website)
const days = [];
for (const u of [...updates].sort((a, b) => b.date.localeCompare(a.date))) {
  let d = days.find((x) => x.date === u.date);
  if (!d) { if (days.length === 7) break; d = { date: u.date, items: [] }; days.push(d); }
  d.items.push(u);
}

const md = [];
md.push(`# Brok3n by Design

Independent games and strange little worlds, built by one person.

Lifelong gamer, single dad, full-time tech. I design, direct, and build everything here — from the first idea through the sound, the jokes, and the final polish. Modern tools (including AI-assisted workflows) are part of the process: I choose the direction and keep refining until it feels right.

**Flow Programming** — build it, play it, question it, take it apart, shape it again until it earns its place. Strange ideas over safe ones.

→ [brok3nbydesign.com](${SITE}) · step inside the [3D studio desk](${SITE}) or the [Neon Castle](${SITE}/castle)
`);

md.push(`### Out now`);
for (const p of out) md.push(line(p));
md.push(`- [Brand film](${L.brand_film}) — a short film about the studio: why it exists, and how one person builds strange worlds alone`);

md.push(`\n### On the workbench`);
for (const p of bench) md.push(line(p));

md.push(`\n### On the shelf\nNot in active development right now; picked back up when inspiration strikes.\n${shelf.map(link).join(" · ")}`);

if (tools.length) {
  md.push(`\n### The Workshop\nSmall free tools for other makers. Each one does one job well. → [brok3nbydesign.com/workshop](${SITE}/workshop)\n`);
  for (const t of tools) {
    if (t.status === "out") {
      const repo = t.get?.href?.includes("github.com") ? t.get.href : null;
      const parts = [repo && `[code](${repo})`, t.try && `[try it](${t.try.href})`].filter(Boolean).join(" · ");
      md.push(`- **${repo ? `[${t.name}](${repo})` : t.name}** — ${t.pitch}${parts ? ` (${parts})` : ""}`);
    } else {
      md.push(`- **${t.name}** — ${t.pitch} *Coming soon.*`);
    }
  }
}

md.push(`\n### Studio Updates\n<!-- UPDATES-START -->\n\n_Short notes on the games being built right now, newest first. Full list: [brok3nbydesign.com/updates](${SITE}/updates)._\n`);
for (const d of days) {
  md.push(`**${day(d.date)}**`);
  for (const u of d.items) {
    const p = byId(u.project);
    md.push(`- ${p ? link(p) : u.project}: ${u.text}`);
  }
  md.push("");
}
md.push(`<!-- UPDATES-END -->`);

md.push(`\n### Follow along
[X](${L.x}) · [Bluesky](${L.bluesky}) · [TikTok](${L.tiktok}) · [YouTube](${L.youtube}) · [itch.io](${L.itch}) · [Field Notes](${SITE}/follow) · [Press kit](${SITE}/press)

Questions, press or collaborations: [${L.email}](mailto:${L.email})
`);

const text = md.join("\n").replace(/\n{3,}/g, "\n\n");
const before = fs.existsSync("README.md") ? fs.readFileSync("README.md", "utf8") : "";
if (text !== before) { fs.writeFileSync("README.md", text); console.log("README.md updated"); }
else console.log("README.md already matches the website");
