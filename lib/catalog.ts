import data from "@/content/catalog.json";

export type ViewKind = "desktop" | "mobile";

export type MediaVariant = {
  mp4?: string;
  preview?: string;
  poster?: string;
  posterSmall?: string;
  seconds?: number;
  width?: number;
  height?: number;
  bytes?: number;
};

export type Run = {
  status: "ok" | "failed" | "pending";
  seconds?: number;
  startedAt?: string;
  finishedAt?: string;
  cliVersion?: string;
  attempts?: number;
  attemptNotes?: string[];
  blocked?: boolean;
  inputTokens?: number;
  outputTokens?: number;
  turns?: number;
  apiCostUsd?: number | null;
  files?: string[];
  sourceBytes?: number;
  artifact?: string | null;
  media?: Partial<Record<ViewKind, MediaVariant>>;
  runtime?: { consoleErrors?: string[]; pageErrors?: string[]; notes?: string[]; note?: string } | null;
};

export type Model = {
  key: string;
  name: string;
  vendor: string;
  family: string;
  model_id: string;
  effort: string;
  effortLabel: string;
  harness: string;
  accent: string;
  // The round the model joined in ("r01", "r02"…). Its builds and videos live under that prefix.
  round: string;
  // The newest model of its line: the home stage and the share cards show these.
  current?: boolean;
  // The model this one replaces in its vendor's line-up, e.g. GPT-6.3 Astra succeeds GPT-6 Astra.
  succeeds?: string;
};

export type Round = { id: string; title: string; date: string };

export type Task = {
  slug: string;
  dir: string;
  order: number;
  title: string;
  category: string;
  noun?: string;
  summary: string;
  watchFor: string[];
  views: ViewKind[];
  interaction: string;
  prompt: string;
  runs: Record<string, Run>;
};

export type Catalog = {
  round: Round;
  rounds: Round[];
  models: Model[];
  tasks: Task[];
};

export const catalog = data as unknown as Catalog;

export const models = catalog.models;
export const tasks = catalog.tasks;
// One model per line, the newest: what the home stage plays.
export const currentModels = models.filter((m) => m.current);

export function roundOf(model: Model): Round {
  return catalog.rounds.find((r) => r.id === model.round) ?? catalog.round;
}

// Builds that exist: models × briefs where the run finished (pending runs are not counted).
export function buildCount() {
  return tasks.reduce((n, t) => n + models.filter((m) => t.runs[m.key] && t.runs[m.key].status !== "pending").length, 0);
}

export function getTask(slug: string) {
  return tasks.find((t) => t.slug === slug);
}

export function getModel(key: string) {
  return models.find((m) => m.key === key);
}

export function pairSlug(a: string, b: string) {
  return `${a}-vs-${b}`;
}

// All unordered model pairs, in catalog order, for /compare pages.
export function allPairs() {
  const out: [Model, Model][] = [];
  for (let i = 0; i < models.length; i++)
    for (let j = i + 1; j < models.length; j++) out.push([models[i], models[j]]);
  return out;
}

export function parsePair(slug: string): [Model, Model] | null {
  for (const [a, b] of allPairs()) {
    if (slug === pairSlug(a.key, b.key)) return [a, b];
  }
  return null;
}

export function formatDuration(s?: number) {
  if (s == null) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return m ? `${m}m ${sec.toString().padStart(2, "0")}s` : `${sec}s`;
}

export function formatUsd(n?: number | null) {
  if (n == null) return "—";
  return `$${n.toFixed(2)}`;
}

export function formatTokens(n?: number) {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

// The view a task is shown in by default: phone-only tasks are portrait everywhere.
export function primaryView(task: Task): ViewKind {
  return task.views[0] ?? "desktop";
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
export function numberWord(n: number, capital = false) {
  const w =
    n < WORDS.length ? WORDS[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${WORDS[n % 10]}` : "") : String(n);
  return capital ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}

// "a SaaS landing page", "a 3D shooter"… for copy that lists the briefs.
export function briefNouns() {
  return tasks.map((t) => t.noun ?? t.title.toLowerCase());
}

export function listJoin(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// "Claude Code 2.1.302" / "Codex CLI 0.163.0", from whatever version string the run recorded.
export function harnessLabel(model: Model) {
  for (const t of tasks) {
    const v = t.runs[model.key]?.cliVersion?.match(/\d+\.\d+\.\d+/)?.[0];
    if (v) return `${model.harness} ${v}`;
  }
  return model.harness;
}
