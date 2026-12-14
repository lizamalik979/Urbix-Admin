import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createAttribute, createSpecRow, createVariant, generateVariants } from "./model";
import { hasBlockingIssues, issuesFromServer, validateVariants, visibleIssues } from "./validation";

const weight = createAttribute("Weight", ["150 g", "250 g"]);
const flavour = createAttribute("Flavour", ["Classic Salted", "Peri Peri"]);
const attributes = [weight, flavour];

const complete = (over = {}) => ({
  ...generateVariants(attributes, [], { coverImageId: "cover.jpg" }).variants[0],
  sellingPrice: "45",
  ...over,
});

const fieldsOf = (result: ReturnType<typeof validateVariants>, id: string) =>
  (result.byVariant[id] || []).map((i) => `${i.field}:${i.kind}`).sort();

describe("validateVariants", () => {
  test("a complete active variant has no issues", () => {
    const v = complete();
    const result = validateVariants(attributes, [v], { defaultPrice: "" });
    assert.deepEqual(result, { byVariant: {}, product: [] });
    assert.equal(hasBlockingIssues(result), false);
  });

  test("active variants need options, a price, stock and an image", () => {
    const v = createVariant({ isDefault: true, stock: "" });
    const result = validateVariants(attributes, [v], { defaultPrice: "" });
    assert.deepEqual(
      fieldsOf(result, v.id),
      [
        "imageIds:required",
        `optionValues.${flavour.id}:required`,
        `optionValues.${weight.id}:required`,
        "sellingPrice:required",
        "stock:required",
      ].sort()
    );
    assert.equal(hasBlockingIssues(result), true);
  });

  test("the product default price satisfies a blank selling price", () => {
    const v = complete({ sellingPrice: "" });
    assert.deepEqual(validateVariants(attributes, [v], { defaultPrice: "40" }).byVariant, {});
  });

  test("stock is optional when inventory isn't tracked", () => {
    const v = complete({ stock: "", trackInventory: false });
    assert.deepEqual(validateVariants(attributes, [v], { defaultPrice: "" }).byVariant, {});
  });

  test("drafts may be incomplete but not invalid", () => {
    const draft = createVariant({ status: "draft", mrp: "40", sellingPrice: "50", costPrice: "-2" });
    const active = complete({ isDefault: true });
    const result = validateVariants(attributes, [active, { ...draft, isDefault: false }], { defaultPrice: "" });
    assert.deepEqual(fieldsOf(result, draft.id), ["costPrice:invalid", "sellingPrice:invalid"]);
  });

  test("duplicate combinations and SKUs (any case) are flagged on the later variant", () => {
    const a = complete({ sku: "CH-1" });
    const b = { ...complete({ sku: "ch-1" }), id: "b", isDefault: false };
    const result = validateVariants(attributes, [a, b], { defaultPrice: "" });
    assert.deepEqual(fieldsOf(result, "b"), ["optionValues:invalid", "sku:invalid"]);
    assert.equal(result.byVariant[a.id], undefined);
  });

  test("number, GST, HSN, barcode, order quantity and spec rules", () => {
    const v = complete({
      stock: "2.5",
      minOrderQty: "5",
      maxOrderQty: "2",
      packSize: "0",
      hsnCode: "12",
      barcode: "123",
      gstRate: "7",
      length: "abc",
      specs: [createSpecRow("", "orphan value")],
      nutrition: { ...createVariant().nutrition, fat: "-1" },
    });
    const result = validateVariants(attributes, [v], { defaultPrice: "" });
    assert.deepEqual(fieldsOf(result, v.id), [
      "barcode:invalid",
      "gstRate:invalid",
      "hsnCode:invalid",
      "length:invalid",
      "maxOrderQty:invalid",
      "nutrition.fat:invalid",
      "packSize:invalid",
      "specs:invalid",
      "stock:invalid",
    ]);
  });

  test("exactly one default, and it must be active", () => {
    const a = complete({ isDefault: false });
    assert.equal(validateVariants(attributes, [a], { defaultPrice: "" }).product.length, 1);
    const draftDefault = { ...complete({ status: "draft" as const, isDefault: true }), id: "d" };
    const active = { ...complete({ isDefault: false }), optionValues: { [weight.id]: "250 g", [flavour.id]: "Peri Peri" } };
    const result = validateVariants(attributes, [draftDefault, active], { defaultPrice: "" });
    assert.deepEqual(fieldsOf(result, "d"), ["isDefault:invalid"]);
  });

  test("attribute problems block publishing", () => {
    const bad = [createAttribute("", ["x"]), createAttribute("Size", ["1.5L"]), createAttribute("size", ["S"])];
    const result = validateVariants(bad, [], { defaultPrice: "" });
    assert.equal(result.product.length, 3);
  });

  test("images no longer in the gallery don't count", () => {
    const v = complete({ imageIds: ["gone.jpg"] });
    const result = validateVariants(attributes, [v], { defaultPrice: "", knownImages: new Set(["cover.jpg"]) });
    assert.deepEqual(fieldsOf(result, v.id), ["imageIds:required"]);
  });
});

test("visibleIssues hides required issues until publish is attempted", () => {
  const issues = [
    { field: "stock", section: "inventory" as const, message: "a", kind: "required" as const },
    { field: "mrp", section: "pricing" as const, message: "b", kind: "invalid" as const },
  ];
  assert.deepEqual(visibleIssues(issues, false).map((i) => i.field), ["mrp"]);
  assert.equal(visibleIssues(issues, true).length, 2);
});

test("issuesFromServer maps indexes to variants and attribute names to ids", () => {
  const variants = [complete(), { ...complete(), id: "second" }];
  const result = issuesFromServer(
    [
      { index: 1, field: "sku", message: 'SKU "X" is already used by "Other"' },
      { index: 0, field: "optionValues.Flavour", message: "Choose a Flavour" },
      { index: -1, field: "isDefault", message: "Mark one variant as the default" },
    ],
    attributes,
    variants
  );
  assert.deepEqual(result.byVariant.second.map((i) => [i.field, i.section]), [["sku", "identity"]]);
  assert.equal(result.byVariant[variants[0].id][0].field, `optionValues.${flavour.id}`);
  assert.deepEqual(result.product, [{ message: "Mark one variant as the default" }]);
});
