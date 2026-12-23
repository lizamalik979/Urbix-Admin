import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanSearchQuery,
  highlightName,
  highlightSku,
  matchedSku,
  searchQueryFor,
  type TextPart,
} from "./productSearch";

/** Parts as a string with matches in [brackets]. */
const marked = (parts: TextPart[]) => parts.map((p) => (p.match ? `[${p.text}]` : p.text)).join("");

describe("cleanSearchQuery / searchQueryFor", () => {
  test("trims, collapses spaces and caps the length", () => {
    assert.equal(cleanSearchQuery("  hill   harvest \n"), "hill harvest");
    assert.equal(cleanSearchQuery("x".repeat(150)).length, 100);
  });

  test("one letter isn't searched; one digit is", () => {
    assert.equal(searchQueryFor("a"), "");
    assert.equal(searchQueryFor("  "), "");
    assert.equal(searchQueryFor("7"), "7");
    assert.equal(searchQueryFor(" ab "), "ab");
  });

  test("a trailing space doesn't change the query", () => {
    assert.equal(searchQueryFor("harvest "), searchQueryFor("harvest"));
  });
});

describe("highlightName", () => {
  test("marks each word where it starts a word of the name", () => {
    assert.equal(marked(highlightName("Hill Harvest Agra Petha", "harv pet")), "Hill [Harv]est Agra [Pet]ha");
  });

  test("is case-insensitive and ignores matches inside a word", () => {
    assert.equal(marked(highlightName("Harvest Chocolate Toffees", "TOFF late")), "Harvest Chocolate [Toff]ees");
  });

  test("the longer word wins when words overlap", () => {
    assert.equal(marked(highlightName("Village Harvest", "har harvest")), "Village [Harvest]");
  });

  test("apostrophes are optional on both sides, like on the server", () => {
    assert.equal(marked(highlightName("Nanima's Harvest", "nanima's")), "[Nanima's] Harvest");
    assert.equal(marked(highlightName("Nanima's Harvest", "nanimas")), "[Nanima's] Harvest");
    assert.equal(marked(highlightName("Nanima's Harvest", "nanima")), "[Nanima]'s Harvest");
  });

  test("regex characters are plain text", () => {
    assert.equal(marked(highlightName("Dal (500g)", "(500")), "Dal ([500]g)");
    assert.equal(marked(highlightName("Dal", ".*")), "Dal");
  });

  test("no query, no marks", () => {
    assert.deepEqual(highlightName("Dal", ""), [{ text: "Dal", match: false }]);
  });
});

describe("highlightSku / matchedSku", () => {
  const skus = ["DMY-SWT-01199-500G", "DMY-SWT-01199-1KG", "DMY-SWT-01200-250G"];

  test("marks the query anywhere in a SKU, case-insensitive", () => {
    assert.equal(marked(highlightSku("DMY-SWT-01199-500G", "01199")), "DMY-SWT-[01199]-500G");
    assert.equal(marked(highlightSku("DMY-SWT-01199-500G", "swt-011")), "DMY-[SWT-011]99-500G");
  });

  test("picks the exact SKU, then a prefix, then any match", () => {
    assert.equal(matchedSku(skus, "dmy-swt-01199-1kg"), "DMY-SWT-01199-1KG");
    assert.equal(matchedSku(skus, "DMY-SWT-012"), "DMY-SWT-01200-250G");
    assert.equal(matchedSku(skus, "1kg"), "DMY-SWT-01199-1KG");
    assert.equal(matchedSku(skus, "harvest"), null);
    assert.equal(matchedSku(skus, ""), null);
  });
});
