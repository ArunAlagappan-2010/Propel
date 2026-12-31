import { diffArrays } from "diff";

/**
 * Who wrote what's in a project, worked out from its version history.
 *
 * Every saved version has an author. Comparing each version with the one
 * before it shows which words are new, and those belong to whoever saved it;
 * words that stay keep their first author, and deleted words count for
 * nobody. What's left at the end is each person's share of the current text.
 *
 * It's an estimate: it credits whoever saves the words, not whoever typed them.
 */
export type Version = { authorId: string | null; text: string };
export type Credits = Map<string | null, number>;

type Line = { text: string; words: string[]; owners: (string | null)[] };

const wordsOf = (line: string) => line.match(/[\p{L}\p{N}_]+/gu) ?? [];

// Past these sizes a comparison gets slow; the change is then treated as a rewrite.
const MAX_LINE_EDITS = 3000;
const MAX_WORD_EDITS = 1500;

function creditHunk(before: Line[], after: string[], author: string | null): Line[] {
  const next = after.map((text) => ({ text, words: wordsOf(text) }));
  const oldWords = before.flatMap((l) => l.words);
  const oldOwners = before.flatMap((l) => l.owners);
  const newWords = next.flatMap((l) => l.words);
  const owners: (string | null)[] = [];
  const changes =
    oldWords.length && newWords.length
      ? diffArrays(oldWords, newWords, { maxEditLength: MAX_WORD_EDITS })
      : undefined;
  if (changes) {
    let o = 0;
    for (const c of changes) {
      if (c.removed) o += c.count;
      else if (c.added) for (let i = 0; i < c.count; i++) owners.push(author);
      else for (let i = 0; i < c.count; i++) owners.push(oldOwners[o++]);
    }
  } else {
    for (let i = 0; i < newWords.length; i++) owners.push(author);
  }
  let at = 0;
  return next.map((l) => ({ ...l, owners: owners.slice(at, (at += l.words.length)) }));
}

/** Words in the latest version, by the person who added them. */
export function creditWords(versions: Version[]): Credits {
  let lines: Line[] = [];
  for (const v of versions) {
    const next = v.text.split("\n").map((l) => l.trim());
    const changes = diffArrays(
      lines.map((l) => l.text),
      next,
      { maxEditLength: MAX_LINE_EDITS },
    );
    if (!changes) {
      lines = creditHunk(lines, next, v.authorId);
      continue;
    }
    const result: Line[] = [];
    let o = 0;
    let removed: Line[] = [];
    let added: string[] = [];
    const flush = () => {
      if (added.length) result.push(...creditHunk(removed, added, v.authorId));
      removed = [];
      added = [];
    };
    for (const c of changes) {
      if (c.removed) {
        removed.push(...lines.slice(o, o + c.count));
        o += c.count;
      } else if (c.added) {
        added.push(...c.value);
      } else {
        flush();
        result.push(...lines.slice(o, o + c.count));
        o += c.count;
      }
    }
    flush();
    lines = result;
  }
  const credits: Credits = new Map();
  for (const l of lines) for (const w of l.owners) credits.set(w, (credits.get(w) ?? 0) + 1);
  return credits;
}

export function addCredits(into: Credits, from: Credits): Credits {
  for (const [who, n] of from) into.set(who, (into.get(who) ?? 0) + n);
  return into;
}

/** Whole percentages that always add up to 100 (or all 0 when nothing is written yet). */
export function percentages(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  const exact = counts.map((c) => (c / total) * 100);
  const out = exact.map(Math.floor);
  const byRemainder = exact
    .map((e, i) => [e - out[i], i] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  for (const [, i] of byRemainder) if (left-- > 0) out[i]++;
  return out;
}
