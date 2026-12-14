import { test } from "node:test";
import assert from "node:assert/strict";
import { createAttribute, createVariant, variantsPayload } from "./model";
import { productFirst, sellsVariants, withProductAsFirst } from "./productVariant";

const weight = createAttribute("Weight", ["100 gms", "250 gms"]);

test("a product without attribute values is a plain product", () => {
  assert.equal(sellsVariants([createAttribute("Weight")], []), false);
  assert.equal(sellsVariants([createAttribute("Weight")], [createVariant()]), false);
  assert.equal(sellsVariants([weight], []), false);
  assert.equal(sellsVariants([weight], [createVariant({ optionValues: { [weight.id]: "100 gms" } })]), true);
});

test("variant 1 takes the product's name, price, stock and photos and is the active default", () => {
  const first = createVariant({ optionValues: { [weight.id]: "100 gms" }, title: "Old", titleEdited: true, sellingPrice: "99", stock: "3", status: "draft" });
  const extra = createVariant({ optionValues: { [weight.id]: "250 gms" }, sellingPrice: "90", stock: "4", isDefault: true });
  const view = withProductAsFirst([first, extra], { stock: 11, imageIds: ["a.jpg", "b.jpg"] });
  assert.equal(view[0].stock, "11");
  assert.deepEqual(view[0].imageIds, ["a.jpg", "b.jpg"]);
  assert.equal(view[0].status, "active");
  assert.deepEqual(view.map((v) => v.isDefault), [true, false]);

  const payload = variantsPayload([weight], view, { defaultPrice: "50", productName: "Turmeric Powder", resolveImage: (r) => r });
  assert.equal(payload[0].title, "Turmeric Powder");
  assert.equal(payload[0].sellingPrice, 50);
  assert.equal(payload[0].stock, 11);
  assert.equal(payload[1].sellingPrice, 90);
});

test("loading puts the default variant first", () => {
  const a = createVariant({ isDefault: false });
  const b = createVariant({ isDefault: true });
  assert.deepEqual(productFirst([a, b]).map((v) => v.id), [b.id, a.id]);
  assert.deepEqual(productFirst([b, a]).map((v) => v.id), [b.id, a.id]);
});
