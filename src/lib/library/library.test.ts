import test from "node:test";
import assert from "node:assert/strict";
import { creditWords, percentages, addCredits } from "./contributions.ts";
import { countsAsWriting, viewKind } from "./kinds.ts";
import { readCsv } from "./csv.ts";
import { googleTextUrl, isGoogleExportHost, parseGoogleFile } from "./links.ts";
import { cleanText, MAX_TEXT } from "./text.ts";

const v = (authorId: string, text: string) => ({ authorId, text });
const credits = (...versions: { authorId: string; text: string }[]) =>
  Object.fromEntries(creditWords(versions));

test("the first version belongs to whoever saved it", () => {
  assert.deepEqual(credits(v("a", "one two three")), { a: 3 });
});

test("a teammate is credited only for the words they add", () => {
  assert.deepEqual(credits(v("a", "Bees hum at 250 Hz."), v("b", "Bees hum at 250 Hz.\nQueens pipe louder.")), {
    a: 5,
    b: 3,
  });
});

test("changing one word in a paragraph doesn't take over the paragraph", () => {
  assert.deepEqual(credits(v("a", "the hive was very loud today"), v("b", "the hive was unusually loud today")), {
    a: 5,
    b: 1,
  });
});

test("deleted words count for nobody", () => {
  assert.deepEqual(credits(v("a", "one two\nthree four"), v("b", "three four")), { a: 2 });
});

test("saving the same text again, or only changing spaces, earns nothing", () => {
  assert.deepEqual(credits(v("a", "x = 1\ny = 2"), v("b", "x = 1\ny = 2"), v("b", "  x = 1\n  y = 2\n\n")), { a: 4 });
});

test("a complete rewrite belongs to the person who rewrote it", () => {
  const old = Array.from({ length: 6000 }, (_, i) => `old${i}`).join("\n");
  const next = Array.from({ length: 6000 }, (_, i) => `new${i}`).join("\n");
  assert.deepEqual(credits(v("a", old), v("b", next)), { b: 6000 });
});

test("words in other scripts are counted", () => {
  assert.deepEqual(credits(v("a", "தேனீக்கள் hum")).a >= 2, true);
});

test("a long history of large files stays quick", () => {
  const base = Array.from({ length: 3000 }, (_, i) => `line ${i} of the program`);
  const versions = Array.from({ length: 20 }, (_, n) => {
    const lines = [...base];
    for (let i = 0; i < 100; i++) lines[(i * 29 + n * 7) % 3000] = `edited ${n} ${i}`;
    return v(n % 2 ? "a" : "b", lines.join("\n"));
  });
  const t = performance.now();
  creditWords(versions);
  assert.ok(performance.now() - t < 5000);
});

test("percentages always add up to 100", () => {
  assert.deepEqual(percentages([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(percentages([0, 0]), [0, 0]);
  assert.deepEqual(percentages([5, 0]), [100, 0]);
  assert.equal(percentages([7, 11, 13, 17]).reduce((a, b) => a + b), 100);
});

test("credits from several files are added together", () => {
  const total = addCredits(new Map([["a", 2]]), new Map([["a", 1], ["b", 4]]));
  assert.deepEqual(Object.fromEntries(total), { a: 3, b: 4 });
});

test("files are recognised by name, and data files don't count as writing", () => {
  assert.equal(viewKind("Paper.PDF"), "pdf");
  assert.equal(viewKind("main.py"), "code");
  assert.equal(viewKind("essay.docx"), "word");
  assert.equal(viewKind("archive.zip"), "other");
  assert.equal(viewKind("Makefile"), "text");
  assert.ok(countsAsWriting("main.py") && countsAsWriting("essay.docx") && countsAsWriting("notes.txt"));
  for (const n of ["data.csv", "data.json", "package-lock.json", "app.min.js", "photo.png", "results.xlsx"]) {
    assert.equal(countsAsWriting(n), false, n);
  }
});

test("only real Google Docs links are read, and only from Google", () => {
  const id = "1aBcDeFgHiJkLmNoPqRsTuVwXyZ012345";
  assert.deepEqual(parseGoogleFile(`https://docs.google.com/document/d/${id}/edit?usp=sharing`), { app: "document", id });
  assert.deepEqual(parseGoogleFile(`https://docs.google.com/document/u/0/d/${id}/edit`), { app: "document", id });
  assert.equal(parseGoogleFile(`https://docs.google.com.evil.test/document/d/${id}/edit`), null);
  assert.equal(parseGoogleFile(`http://docs.google.com/document/d/${id}`), null);
  assert.equal(parseGoogleFile(`https://docs.google.com/document/d/e/2PACX-${id}/pub`), null);
  assert.equal(parseGoogleFile("not a link"), null);
  assert.equal(googleTextUrl({ app: "spreadsheets", id }), null);
  assert.ok(isGoogleExportHost(new URL("https://doc-0s-1c-docs.googleusercontent.com/x")));
  assert.equal(isGoogleExportHost(new URL("https://accounts.google.com/x")), false);
  assert.equal(isGoogleExportHost(new URL("https://evilgoogleusercontent.com/x")), false);
});

test("stored text is cleaned and capped", () => {
  assert.equal(cleanText("\uFEFFa\u0000b\r\nc"), "ab\nc");
  assert.equal(cleanText("x".repeat(MAX_TEXT + 5)).length, MAX_TEXT);
});

test("readCsv handles quotes, commas and a missing last line break", () => {
  assert.deepEqual(readCsv('a,b\r\n"x, y","say ""hi"""\n1,', ","), [["a", "b"], ["x, y", 'say "hi"'], ["1", ""]]);
  assert.deepEqual(readCsv("a\tb\n", "\t"), [["a", "b"]]);
  assert.equal(readCsv("1\n2\n3\n", ",", 2).length, 2);
});
