import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_IMPORT_BYTES,
  changeCount,
  checkImportFile,
  filenameFromDisposition,
  readErrorBody,
  rowErrorsCsv,
  rowErrorsOf,
  rowsLabel,
  type ImportReport,
} from "./productCsv";

describe("rowsLabel", () => {
  test("names one row, a range, or a list", () => {
    assert.equal(rowsLabel([7]), "Row 7");
    assert.equal(rowsLabel([4, 2, 3]), "Rows 2–4");
    assert.equal(rowsLabel([9, 2, 5]), "Rows 2, 5, 9");
    assert.equal(rowsLabel([]), "File");
  });
});

describe("checkImportFile", () => {
  test("accepts a CSV within the size limit", () => {
    assert.equal(checkImportFile({ name: "products.csv", size: 120, type: "text/csv" }), null);
    assert.equal(checkImportFile({ name: "PRODUCTS.CSV", size: 120, type: "" }), null);
  });

  test("explains how to turn a spreadsheet into a CSV", () => {
    assert.match(checkImportFile({ name: "products.xlsx", size: 120, type: "" }) ?? "", /CSV UTF-8/);
  });

  test("refuses empty, oversized and non-CSV files", () => {
    assert.match(checkImportFile({ name: "a.csv", size: 0, type: "text/csv" }) ?? "", /empty/);
    assert.match(checkImportFile({ name: "a.csv", size: MAX_IMPORT_BYTES + 1, type: "text/csv" }) ?? "", /2 MB/);
    assert.match(checkImportFile({ name: "a.txt", size: 10, type: "text/plain" }) ?? "", /\.csv/);
  });
});

describe("filenameFromDisposition", () => {
  test("reads quoted, bare and encoded filenames", () => {
    assert.equal(filenameFromDisposition('attachment; filename="products-2026-12-15.csv"'), "products-2026-12-15.csv");
    assert.equal(filenameFromDisposition("attachment; filename=template.csv"), "template.csv");
    assert.equal(filenameFromDisposition("attachment; filename*=UTF-8''caf%C3%A9.csv"), "café.csv");
  });

  test("returns null without a filename", () => {
    assert.equal(filenameFromDisposition(undefined), null);
    assert.equal(filenameFromDisposition("inline"), null);
  });
});

describe("error bodies", () => {
  const body = {
    success: false,
    message: "2 problems found; nothing was imported.",
    errors: [
      { rows: [7], product: "basmati-rice", message: "sellingPrice: Selling price can't be more than the MRP", text: "Row 7 …" },
      { rows: [9, 10], product: "", message: 'category: "Snaks" doesn\'t exist' },
      "not a row error",
    ],
  };

  test("reads a body sent as JSON text or as a Blob", async () => {
    assert.deepEqual(await readErrorBody(JSON.stringify(body)), body);
    assert.deepEqual(await readErrorBody(new Blob([JSON.stringify(body)])), body);
    assert.deepEqual(await readErrorBody(body), body);
    assert.equal(await readErrorBody("<html>Bad gateway</html>"), undefined);
  });

  test("keeps only row problems", () => {
    const errors = rowErrorsOf(body);
    assert.equal(errors.length, 2);
    assert.deepEqual(rowErrorsOf({ message: "x" }), []);
    assert.deepEqual(rowErrorsOf(undefined), []);
  });

  test("lists row problems as CSV", () => {
    const csv = rowErrorsCsv(rowErrorsOf(body));
    assert.equal(
      csv,
      'Rows,Product,Problem\r\n7,basmati-rice,sellingPrice: Selling price can\'t be more than the MRP\r\n9 10,,"category: ""Snaks"" doesn\'t exist"',
    );
  });
});

test("changeCount counts created and updated products only", () => {
  const item = { name: "x", category: "c", rows: [2] };
  const report: ImportReport = {
    dryRun: true,
    rows: 5,
    created: [{ ...item, variants: 2, placeholderImages: false }],
    updated: [{ ...item, id: "1", changes: ["price"] }, { ...item, id: "2", changes: ["stock"] }],
    unchanged: [{ ...item, id: "3" }],
    skipped: [{ ...item, reason: "Already in the catalogue" }],
    categoriesCreated: [],
    errors: [],
  };
  assert.equal(changeCount(report), 3);
});
