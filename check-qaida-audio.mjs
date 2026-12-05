import { existsSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Run from the Angular project root using Node 24.
const mappingOnly = process.argv.includes("--mapping-only");
const dataPath = path.resolve(
  mappingOnly
    ? "qaida/data/qaida-books.ts"
    : "src/app/feutures/academic/learning/qaida/data/qaida-books.ts",
);
const { QAIDA_BOOKS } = await import(pathToFileURL(dataPath).href);
const publicRoot = path.resolve("public");
const expected = new Map();
const chapters = new Map();
const ids = new Set();
const issues = [];
const missingImages = [];
const unmapped = [];
let regionsCount = 0;
let continuations = 0;

function available(file) {
  try {
    const stat = statSync(path.resolve(publicRoot, file));
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}
function add(file, flagged) {
  if (!file) return;
  const previous = expected.get(file);
  if (previous && previous.flagged !== flagged) {
    issues.push(`Conflicting availability: ${file}`);
  }
  expected.set(file, { flagged });
}
for (const book of QAIDA_BOOKS) {
  for (const page of book.lessons) {
    if (!mappingOnly && !available(page.image)) missingImages.push(page.image);
    const pageAudio = new Set();
    const allRegions = [];
    for (const item of page.hotspots) {
      const id = `${book.id}:${item.id}`;
      if (ids.has(id)) issues.push(`Duplicate hotspot ID: ${id}`);
      ids.add(id);
      if (pageAudio.has(item.audio))
        issues.push(`Duplicate recording on same page: ${id}`);
      pageAudio.add(item.audio);
      if (item.continuation) continuations++;
      add(item.audio, item.audioAvailable === false);
      add(item.pronunciationAudio, item.pronunciationAvailable === false);
      for (const region of item.regions?.length ? item.regions : [item]) {
        regionsCount++;
        const { left, top, width, height } = region;
        if (
          ![left, top, width, height].every(Number.isFinite) ||
          left < 0 ||
          top < 0 ||
          width <= 0 ||
          height <= 0 ||
          left + width > 100.001 ||
          top + height > 100.001
        )
          issues.push(`Invalid region: ${id}`);
        allRegions.push({ id, left, top, width, height });
      }
      if (item.kind === "item") {
        const key = `${book.id}:${item.chapter}`;
        const stats = chapters.get(key) ?? {
          chapter: item.chapter,
          simple: new Set(),
          pronunciation: new Set(),
          unavailable: new Set(),
        };
        stats.simple.add(item.audio);
        if (item.pronunciationAudio)
          stats.pronunciation.add(item.pronunciationAudio);
        if (item.audioAvailable === false) stats.unavailable.add(item.audio);
        if (item.pronunciationAudio && item.pronunciationAvailable === false)
          stats.unavailable.add(item.pronunciationAudio);
        chapters.set(key, stats);
      }
    }
    // Check positive-area overlap only; a tiny rounding tolerance allows touching edges.
    for (let i = 0; i < allRegions.length; i++) {
      const a = allRegions[i];
      for (const b of allRegions.slice(i + 1)) {
        const w =
          Math.min(a.left + a.width, b.left + b.width) -
          Math.max(a.left, b.left);
        const h =
          Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
        if (w > 0.05 && h > 0.05)
          issues.push(`Overlapping regions: ${a.id}, ${b.id}`);
      }
    }
  }
  const folder = path.join(publicRoot, "qaida", book.id, "audio");
  if (!mappingOnly && existsSync(folder)) {
    for (const filename of readdirSync(folder)) {
      const file = `qaida/${book.id}/audio/${filename}`;
      if (filename.toLowerCase().endsWith(".mp3") && !expected.has(file))
        unmapped.push(file);
    }
  }
}
const missing = mappingOnly
  ? []
  : [...expected.keys()].filter((file) => !available(file));
const flagged = [...expected.entries()]
  .filter(([, v]) => v.flagged)
  .map(([file]) => file);
const restored = mappingOnly ? [] : flagged.filter(available);
console.table(
  [...chapters.values()].map((s) => ({
    chapter: s.chapter,
    simple: s.simple.size,
    pronunciation: s.pronunciation.size,
    knownMissing: s.unavailable.size,
  })),
);
console.log("Unique audio paths:", expected.size);
console.log("Clickable regions:", regionsCount);
console.log("Cross-page continuations:", continuations);
console.log("Known missing audio paths:", flagged.length);
for (const file of flagged) console.log("  FLAGGED:", file);
if (!mappingOnly) {
  console.log("Actual missing/empty files:", missing.length);
  for (const file of missing) console.log("  MISSING:", file);
  console.log("Missing images:", missingImages.length, missingImages);
  console.log("Unmapped audio:", unmapped.length, unmapped);
  console.log(
    "Restored files still flagged unavailable:",
    restored.length,
    restored,
  );
}
console.log("Mapping issues:", issues.length);
for (const issue of issues) console.log("  ISSUE:", issue);
console.log("This audit does not verify spoken content.");
if (
  issues.length ||
  missing.length ||
  missingImages.length ||
  restored.length ||
  unmapped.length
)
  process.exitCode = 1;
