import { test } from "node:test";
import assert from "node:assert/strict";
import { createAttribute } from "./model";
import { createEditorState, variantEditorReducer as reduce, type VariantEditorAction } from "./reducer";
import type { VariantEditorState } from "../../types/variant";

const run = (state: VariantEditorState, ...actions: VariantEditorAction[]) => actions.reduce(reduce, state);

const weight = createAttribute("Weight", ["150 g", "250 g"]);
const flavour = createAttribute("Flavour", ["Classic Salted", "Peri Peri"]);

test("the done-when flow: generate, fill one, apply pricing and specs to all, bulk-set stock", () => {
  let state = run(createEditorState([weight, flavour]), { type: "generate", coverImageId: "cover.jpg" });
  assert.equal(state.variants.length, 4);
  // Variant 1 is the product (edited in the product form), so the first extra variant opens
  assert.equal(state.expandedId, state.variants[1].id);

  const first = state.variants[0].id;
  state = run(
    state,
    { type: "updateVariant", id: first, patch: { mrp: "50", sellingPrice: "45", gstRate: "12", hsnCode: "20052000" } },
    { type: "updateVariant", id: first, patch: { specs: [{ id: "r1", key: "Shelf life", value: "6 months" }] } },
    { type: "applySection", id: first, section: "pricing" },
    { type: "applySection", id: first, section: "specs" },
    { type: "selectAll", selected: true },
    { type: "bulkEdit", patch: { stock: "40" } }
  );
  for (const v of state.variants) {
    assert.equal(v.sellingPrice, "45");
    assert.equal(v.gstRate, "12");
    assert.equal(v.specs[0].value, "6 months");
    assert.equal(v.stock, "40");
  }
  // Generating again adds nothing
  assert.equal(reduce(state, { type: "generate" }), state);
});

test("renaming an attribute keeps the variants' values; untyped titles stay blank", () => {
  const state = run(
    createEditorState([weight, flavour]),
    { type: "generate" },
    { type: "renameAttribute", attributeId: weight.id, name: "Net Weight" }
  );
  assert.equal(state.variants[0].optionValues[weight.id], "150 g");
  assert.equal(state.variants[0].title, "");
});

test("removing a value clears it from variants but keeps them", () => {
  const state = run(
    createEditorState([weight, flavour]),
    { type: "generate" },
    { type: "removeAttributeValue", attributeId: flavour.id, value: "Peri Peri" }
  );
  assert.equal(state.variants.length, 4);
  assert.equal(state.variants[1].optionValues[flavour.id], undefined);
  assert.equal(state.variants[1].title, "");
  assert.deepEqual(state.attributes[1].values, ["Classic Salted"]);
});

test("a typed title sticks, and can be cleared (blank = the product name)", () => {
  let state = run(createEditorState([weight, flavour]), { type: "generate" });
  const id = state.variants[0].id;
  state = run(state, { type: "setTitle", id, title: "Party pack" }, { type: "setOptionValue", id, attributeId: weight.id, value: "250 g" });
  assert.equal(state.variants[0].title, "Party pack");
  assert.equal(state.variants[0].titleEdited, true);
  // Backspacing to empty must leave it empty, not refill it
  state = reduce(state, { type: "setTitle", id, title: "" });
  assert.equal(state.variants[0].title, "");
  assert.equal(state.variants[0].titleEdited, false);
  state = reduce(state, { type: "setTitle", id, title: "P" });
  assert.equal(state.variants[0].title, "P");
});

test("duplicate opens the copy; remove clears selection and the default moves", () => {
  let state = run(createEditorState([weight, flavour]), { type: "generate" });
  const first = state.variants[0].id;
  state = run(state, { type: "duplicate", id: first });
  assert.equal(state.variants.length, 5);
  assert.equal(state.expandedId, state.variants[1].id);
  state = run(state, { type: "toggleSelect", id: first }, { type: "remove", id: first });
  assert.deepEqual(state.selectedIds, []);
  assert.equal(state.variants.filter((v) => v.isDefault).length, 1);
});

test("focus expands the variant and bumps the nonce", () => {
  let state = run(createEditorState([weight, flavour]), { type: "generate" });
  const id = state.variants[2].id;
  state = run(state, { type: "focus", id, section: "pricing" }, { type: "focus", id, section: "pricing" });
  assert.equal(state.expandedId, id);
  assert.equal(state.focus?.nonce, 2);
});

test("pruneImages drops refs that left the gallery", () => {
  let state = run(createEditorState([weight]), { type: "generate", coverImageId: "a" });
  state = reduce(state, { type: "addImages", id: state.variants[0].id, refs: ["b", "a"] });
  assert.deepEqual(state.variants[0].imageIds, ["a", "b"]);
  state = reduce(state, { type: "pruneImages", knownRefs: ["b"] });
  assert.deepEqual(state.variants.map((v) => v.imageIds), [["b"], []]);
});

test("a value typed on a variant is added to the attribute; an existing one keeps its spelling", () => {
  const w = createAttribute("Weight", ["100 gms"]);
  let state = run(createEditorState([w]), { type: "generate" }, { type: "addVariant" });
  const second = state.variants[1].id;
  state = reduce(state, { type: "setOptionValue", id: second, attributeId: w.id, value: " 250 gms " });
  assert.equal(state.variants[1].optionValues[w.id], "250 gms");
  assert.deepEqual(state.attributes[0].values, ["100 gms", "250 gms"]);
  state = reduce(state, { type: "setOptionValue", id: second, attributeId: w.id, value: "100 GMS" });
  assert.equal(state.variants[1].optionValues[w.id], "100 gms");
  assert.deepEqual(state.attributes[0].values, ["100 gms", "250 gms"]);
});

test("picking the product's option starts variant 1; Add variant comes after it", () => {
  const w = createAttribute("Weight", []);
  let state = reduce(createEditorState([w]), { type: "setProductOption", attributeId: w.id, value: "100 gms" });
  assert.equal(state.variants.length, 1);
  assert.equal(state.variants[0].optionValues[w.id], "100 gms");
  assert.deepEqual(state.attributes[0].values, ["100 gms"]);

  state = reduce(state, { type: "addVariant" });
  assert.equal(state.variants.length, 2);
  assert.equal(state.expandedId, state.variants[1].id);
  // Nothing moves above the product
  state = reduce(state, { type: "move", id: state.variants[1].id, toIndex: 0 });
  assert.equal(state.variants[0].optionValues[w.id], "100 gms");
});

test("Add variant with no product variant yet starts it first", () => {
  const state = reduce(createEditorState([createAttribute("Weight", ["100 gms"])]), { type: "addVariant" });
  assert.equal(state.variants.length, 2);
  assert.equal(state.expandedId, state.variants[1].id);
});

test("generate: the product keeps its pick and the other combinations become variants", () => {
  const w = createAttribute("Weight", ["100 gms", "250 gms", "500 gms"]);
  let state = reduce(createEditorState([w]), { type: "setProductOption", attributeId: w.id, value: "250 gms" });
  state = reduce(state, { type: "generate" });
  assert.deepEqual(
    state.variants.map((v) => v.optionValues[w.id]),
    ["250 gms", "100 gms", "500 gms"]
  );
});

test("generate: a product without its option takes the first combination", () => {
  const w = createAttribute("Weight", ["100 gms", "250 gms"]);
  let state = reduce(createEditorState([w]), { type: "addVariant" });
  // variant 1 (no weight yet) and one blank extra; the extra gets nothing from generate, the product takes 100 gms
  state = reduce(state, { type: "setOptionValue", id: state.variants[1].id, attributeId: w.id, value: "250 gms" });
  state = reduce(state, { type: "generate" });
  assert.deepEqual(state.variants.map((v) => v.optionValues[w.id]), ["100 gms", "250 gms"]);
});
