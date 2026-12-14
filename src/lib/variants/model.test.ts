import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { VariantAttribute } from "../../types/variant";
import {
  applySectionToAll,
  autoTitle,
  bulkEdit,
  completedSections,
  createAttribute,
  createSpecRow,
  createVariant,
  duplicateVariant,
  ensureSingleDefault,
  generateVariants,
  lowestActivePrice,
  margin,
  moveVariant,
  parseWeight,
  priceSummary,
  removeVariant,
  savedAttributes,
  setDefault,
  stockState,
  totalStock,
  variantsFromProduct,
  generateBlocker,
  addVariantBlocker,
  variantsPayload,
} from "./model";

const weight = createAttribute("Weight", ["150 g", "250 g"]);
const flavour = createAttribute("Flavour", ["Classic Salted", "Peri Peri"]);
const attributes: VariantAttribute[] = [weight, flavour];

const generated = () => generateVariants(attributes, [], { coverImageId: "cover.jpg" }).variants;

describe("generateVariants", () => {
  test("creates one variant per combination: 2 weights × 2 flavours = 4", () => {
    const result = generateVariants(attributes, [], { coverImageId: "cover.jpg" });
    assert.equal(result.added, 4);
    assert.deepEqual(
      result.variants.map((v) => autoTitle(v, attributes)),
      ["150 g / Classic Salted", "150 g / Peri Peri", "250 g / Classic Salted", "250 g / Peri Peri"]
    );
    // No title of their own: they're sold under the product name
    assert.ok(result.variants.every((v) => v.title === "" && !v.titleEdited));
    assert.ok(result.variants.every((v) => v.status === "active" && v.imageIds[0] === "cover.jpg"));
    assert.equal(result.variants.filter((v) => v.isDefault).length, 1);
    assert.equal(result.variants[0].isDefault, true);
  });

  test("prefills net weight from the Weight option", () => {
    const [first] = generated();
    assert.equal(first.netWeight, "150");
    assert.equal(first.netWeightUnit, "g");
  });

  test("skips combinations that already exist and never changes or deletes existing variants", () => {
    const existing = createVariant({ optionValues: { [weight.id]: "250 g", [flavour.id]: "Peri Peri" }, sellingPrice: "70", sku: "KEEP", isDefault: true });
    const stray = createVariant({ optionValues: { [weight.id]: "500 g" }, status: "draft" });
    const result = generateVariants(attributes, [existing, stray]);
    assert.equal(result.added, 3);
    assert.equal(result.existing, 1);
    assert.equal(result.variants[0], existing);
    assert.equal(result.variants[1], stray);
    assert.equal(result.variants.length, 5);
  });

  test("does nothing when every attribute isn't filled in", () => {
    assert.equal(generateVariants([weight, createAttribute("Flavour", [])], []).added, 0);
  });
});

describe("duplicateVariant", () => {
  test("copies everything except SKU, barcode and isDefault, and appends (copy)", () => {
    const source = {
      ...generated()[0],
      sku: "CH-150",
      barcode: "8901234567890",
      mrp: "50",
      sellingPrice: "45",
      highlights: ["Crunchy"],
      specs: [createSpecRow("Shelf life", "6 months")],
    };
    const copy = duplicateVariant(source, attributes);
    assert.notEqual(copy.id, source.id);
    assert.equal(copy.title, source.title);
    assert.equal(copy.sku, "");
    assert.equal(copy.barcode, "");
    assert.equal(copy.isDefault, false);
    assert.deepEqual(copy.optionValues, source.optionValues);
    assert.equal(copy.mrp, "50");
    assert.deepEqual(copy.highlights, ["Crunchy"]);
    assert.notEqual(copy.highlights, source.highlights);
    assert.deepEqual(copy.specs.map((r) => [r.key, r.value]), [["Shelf life", "6 months"]]);
    assert.notEqual(copy.specs[0].id, source.specs[0].id);
  });
});

describe("applySectionToAll", () => {
  test("copies only that section's fields to the other variants", () => {
    const variants = generated();
    const source = { ...variants[1], mrp: "50", sellingPrice: "45", gstRate: "12", hsnCode: "2005", stock: "99", sku: "SRC" };
    const before = [variants[0], source, variants[2], variants[3]];
    const after = applySectionToAll(before, source.id, "pricing");
    for (const v of after.filter((x) => x.id !== source.id)) {
      assert.equal(v.mrp, "50");
      assert.equal(v.sellingPrice, "45");
      assert.equal(v.gstRate, "12");
      assert.equal(v.hsnCode, "2005");
      assert.equal(v.stock, "0", "inventory is untouched");
      assert.equal(v.sku, "", "identity is untouched");
    }
    assert.equal(after[1], source);
  });

  test("specs are copied as new rows", () => {
    const variants = generated();
    variants[0] = { ...variants[0], specs: [createSpecRow("Ingredients", "Potato, oil")] };
    const after = applySectionToAll(variants, variants[0].id, "specs");
    assert.deepEqual(after[3].specs.map((r) => r.key), ["Ingredients"]);
    assert.notEqual(after[3].specs[0].id, variants[0].specs[0].id);
    assert.notEqual(after[3].specs, after[2].specs);
  });
});

describe("bulkEdit", () => {
  test("sets price, stock, status and GST on the selected variants only", () => {
    const variants = generated();
    const ids = [variants[0].id, variants[2].id];
    const after = bulkEdit(variants, ids, { sellingPrice: "40", stock: "12.7", status: "draft", gstRate: "12" });
    assert.deepEqual([after[0].sellingPrice, after[0].stock, after[0].status, after[0].gstRate], ["40", "12", "draft", "12"]);
    assert.deepEqual([after[1].sellingPrice, after[1].stock, after[1].status], ["", "0", "active"]);
    assert.equal(after[2].stock, "12");
  });
});

describe("default, order and removal", () => {
  test("setDefault leaves exactly one default", () => {
    const after = setDefault(generated(), generated()[0].id);
    assert.equal(after.filter((v) => v.isDefault).length, 1);
    const variants = generated();
    const moved = setDefault(variants, variants[2].id);
    assert.deepEqual(moved.map((v) => v.isDefault), [false, false, true, false]);
  });

  test("ensureSingleDefault picks the first active variant", () => {
    const a = createVariant({ status: "draft" });
    const b = createVariant();
    assert.deepEqual(ensureSingleDefault([a, b]).map((v) => v.isDefault), [false, true]);
    const two = ensureSingleDefault([{ ...a, isDefault: true }, { ...b, isDefault: true }]);
    assert.deepEqual(two.map((v) => v.isDefault), [true, false]);
  });

  test("removing the default hands it to another variant", () => {
    const variants = generated();
    const after = removeVariant(variants, variants[0].id);
    assert.equal(after.length, 3);
    assert.equal(after.filter((v) => v.isDefault).length, 1);
  });

  test("moveVariant reorders and clamps", () => {
    const variants = generated();
    assert.deepEqual(moveVariant(variants, variants[0].id, 2).map((v) => v.id), [variants[1].id, variants[2].id, variants[0].id, variants[3].id]);
    assert.equal(moveVariant(variants, variants[3].id, 99), variants);
  });
});

describe("pricing and stock", () => {
  test("a blank selling price falls back to the default price", () => {
    const v = createVariant();
    assert.equal(priceSummary(v, 40, 0)?.pays, 40);
    assert.equal(priceSummary(v, "", 0), null);
  });

  test("an MRP gives the discount; without one the product discount applies", () => {
    assert.deepEqual(priceSummary(createVariant({ mrp: "50", sellingPrice: "45" }), 0, 10), { pays: 45, was: 50, discountPercent: 10, source: "mrp" });
    assert.deepEqual(priceSummary(createVariant({ sellingPrice: "70" }), 0, 10), { pays: 63, was: 70, discountPercent: 10, source: "product" });
    assert.deepEqual(priceSummary(createVariant({ sellingPrice: "70" }), 0, 0), { pays: 70, was: null, discountPercent: 0, source: "none" });
  });

  test("margin needs a cost price", () => {
    assert.equal(margin(createVariant({ sellingPrice: "50" }), 0), null);
    assert.deepEqual(margin(createVariant({ sellingPrice: "50", costPrice: "30" }), 0), { amount: 20, percent: 40 });
  });

  test("product stock is the sum; From price is the lowest active selling price", () => {
    const variants = [
      createVariant({ stock: "5", sellingPrice: "45" }),
      createVariant({ stock: "7", sellingPrice: "30", status: "draft" }),
      createVariant({ stock: "", sellingPrice: "" }),
    ];
    assert.equal(totalStock(variants), 12);
    assert.equal(lowestActivePrice(variants, 40), 40);
    assert.equal(lowestActivePrice(variants, ""), 45);
  });

  test("stockState follows the low-stock threshold", () => {
    assert.equal(stockState(createVariant({ stock: "0" })), "out");
    assert.equal(stockState(createVariant({ stock: "3", lowStockThreshold: "5" })), "low");
    assert.equal(stockState(createVariant({ stock: "30" })), "in");
    assert.equal(stockState(createVariant({ stock: "0", trackInventory: false })), "in");
  });
});

test("parseWeight", () => {
  assert.deepEqual(parseWeight("150 g"), { value: "150", unit: "g" });
  assert.deepEqual(parseWeight("1,5L"), { value: "1.5", unit: "l" });
  assert.deepEqual(parseWeight("500ml"), { value: "500", unit: "ml" });
  assert.equal(parseWeight("Peri Peri"), null);
});

test("completedSections counts filled-in sections; nutrition only for food", () => {
  const v = { ...generated()[0], sku: "X", mrp: "50", sellingPrice: "45", gstRate: "12" };
  const food = completedSections(v, attributes, { isFood: true, defaultPrice: "" });
  assert.equal(food.sections.length, 8);
  assert.deepEqual(food.done, ["identity", "media", "pricing", "inventory"]);
  assert.equal(completedSections(v, attributes, { isFood: false, defaultPrice: "" }).sections.length, 7);
});

describe("saving and loading", () => {
  test("payload resolves the default price, images and option names; savedAttributes keeps used values", () => {
    const variants = generated().slice(0, 2).map((v, i) => ({ ...v, sellingPrice: i === 0 ? "" : "45", imageIds: ["upload:1", "gone"] }));
    const payload = variantsPayload(attributes, variants, {
      defaultPrice: "40",
      resolveImage: (ref) => (ref === "upload:1" ? "https://cdn/1.jpg" : null),
    });
    assert.equal(payload[0].sellingPrice, 40);
    assert.equal(payload[1].sellingPrice, 45);
    assert.deepEqual(payload[0].images, ["https://cdn/1.jpg"]);
    assert.deepEqual(payload[1].optionValues, { Weight: "150 g", Flavour: "Peri Peri" });
    assert.equal(payload[1].label, "150 g / Peri Peri");
    assert.equal(payload[1].position, 1);
    assert.deepEqual(savedAttributes(attributes, variants), [
      { name: "Weight", values: ["150 g"] },
      { name: "Flavour", values: ["Classic Salted", "Peri Peri"] },
    ]);
  });

  test("a saved variant round-trips through the payload and back", () => {
    const original = {
      ...generated()[1],
      sku: "CH-150-PP",
      mrp: "50",
      sellingPrice: "45",
      costPrice: "30",
      gstRate: "12",
      hsnCode: "20052000",
      stock: "25",
      maxOrderQty: "10",
      warehouse: "Mumbai",
      shippingWeight: "170",
      length: "20",
      width: "5",
      height: "28",
      packSize: "1",
      shortDescription: "Tangy",
      highlights: ["Crunchy", "No MSG"],
      specs: [createSpecRow("Diet type", "Veg")],
      nutrition: { ...generated()[1].nutrition, energyKcal: "540", protein: "6.5" },
      imageIds: ["https://cdn/1.jpg"],
    };
    const [payload] = variantsPayload(attributes, [original], { defaultPrice: "", resolveImage: (r) => r });
    // What the server stores and returns: the selling price lives in `price`
    const stored = { ...payload, price: payload.sellingPrice, stock: payload.stock ?? 0 };
    const [loaded] = variantsFromProduct([stored], attributes);
    for (const key of ["sku", "mrp", "sellingPrice", "costPrice", "gstRate", "hsnCode", "stock", "maxOrderQty", "warehouse", "length", "packSize", "shortDescription", "title", "status"] as const) {
      assert.equal(loaded[key], original[key], key);
    }
    assert.deepEqual(loaded.optionValues, original.optionValues);
    assert.deepEqual(loaded.highlights, original.highlights);
    assert.deepEqual(loaded.specs.map((r) => [r.key, r.value]), [["Diet type", "Veg"]]);
    assert.equal(loaded.nutrition.protein, "6.5");
    assert.equal(loaded.titleEdited, false);
  });

  test("a variant without its own title is saved under the product name, and loads blank again", () => {
    const [blank, named] = generated();
    const payload = variantsPayload(attributes, [blank, { ...named, title: "Party pack", titleEdited: true }], {
      defaultPrice: "40",
      productName: "Kettle Chips",
      resolveImage: (r) => r,
    });
    assert.deepEqual(payload.map((p) => p.title), ["Kettle Chips", "Party pack"]);
    const stored = payload.map((p) => ({ ...p, price: p.sellingPrice, stock: p.stock ?? 0 }));
    const loaded = variantsFromProduct(stored, attributes, { productName: "Kettle Chips" });
    assert.deepEqual(loaded.map((v) => v.title), ["", "Party pack"]);
    assert.deepEqual(loaded.map((v) => v.titleEdited), [false, true]);
  });

  test("old variants (options, price, stock, sku only) load with sensible defaults", () => {
    const legacy = [
      { options: [{ name: "Weight", value: "150 g" }], label: "150 g", sku: "OLD", price: 40, stock: 3, images: [] },
      { options: [{ name: "Weight", value: "250 g" }], label: "250 g", price: 60, stock: 1, images: ["b.jpg"] },
    ];
    const loaded = variantsFromProduct(legacy, [weight], { coverRef: "cover.jpg" });
    assert.deepEqual(loaded.map((v) => v.status), ["active", "active"]);
    assert.deepEqual(loaded.map((v) => v.isDefault), [true, false]);
    assert.deepEqual(loaded[0].imageIds, ["cover.jpg"]);
    assert.deepEqual(loaded[1].imageIds, ["b.jpg"]);
    assert.equal(loaded[0].sellingPrice, "40");
    assert.equal(loaded[0].title, "");
    assert.equal(loaded[0].titleEdited, false);
    assert.equal(loaded[0].trackInventory, true);
  });

  test("a saved draft without images stays without images (no cover fallback)", () => {
    const [loaded] = variantsFromProduct(
      [{ options: [{ name: "Weight", value: "150 g" }], label: "150 g", status: "draft", price: null, stock: 0, images: [] }],
      [weight],
      { coverRef: "cover.jpg" }
    );
    assert.equal(loaded.status, "draft");
    assert.deepEqual(loaded.imageIds, []);
  });

  test("variants load in their saved position order", () => {
    const loaded = variantsFromProduct(
      [
        { options: [{ name: "Weight", value: "250 g" }], label: "250 g", price: 60, stock: 1, images: [], position: 1 },
        { options: [{ name: "Weight", value: "150 g" }], label: "150 g", price: 40, stock: 1, images: [], position: 0 },
      ],
      [weight]
    );
    assert.deepEqual(loaded.map((v) => autoTitle(v, [weight])), ["150 g", "250 g"]);
  });
});

describe("generateBlocker", () => {
  test("says what is missing, in order", () => {
    assert.equal(generateBlocker([], [])?.kind, "noAttributes");
    const blank = createAttribute("");
    assert.deepEqual(
      [generateBlocker([blank], [])?.kind, generateBlocker([blank], [])?.attributeId, generateBlocker([blank], [])?.field],
      ["unnamed", blank.id, "name"]
    );
    const weight = createAttribute("Weight");
    const flavour = createAttribute("Flavour", ["Classic"]);
    const b = generateBlocker([weight, flavour], []);
    assert.equal(b?.kind, "noValues");
    assert.equal(b?.attributeId, weight.id);
    assert.match(b?.message ?? "", /Weight/);
  });

  test("is null when generating would add variants, and allExist once they do", () => {
    const attrs = [createAttribute("Weight", ["150 g", "250 g"])];
    assert.equal(generateBlocker(attrs, []), null);
    const { variants } = generateVariants(attrs, []);
    assert.equal(generateBlocker(attrs, variants)?.kind, "allExist");
    assert.equal(addVariantBlocker(attrs, variants), null);
  });

  test("Add variant only needs a named attribute", () => {
    assert.equal(addVariantBlocker([createAttribute("Weight")], []), null);
    assert.equal(addVariantBlocker([createAttribute("")], [])?.kind, "unnamed");
  });
});
