import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  emptySpecifications,
  filledSpecifications,
  formatSpecWeight,
  specificationsFromProduct,
  specificationsPayload,
  splitIngredients,
  validateSpecifications,
} from "./productSpecifications";

describe("splitIngredients", () => {
  test("splits on commas and semicolons but not inside brackets", () => {
    assert.deepEqual(splitIngredients("Wheat flour, Emulsifiers (INS 322, 471); Salt [iodised, fine]."), [
      "Wheat flour",
      "Emulsifiers (INS 322, 471)",
      "Salt [iodised, fine]",
    ]);
  });

  test("drops an 'Ingredients:' prefix, new lines and blanks", () => {
    assert.deepEqual(splitIngredients("Ingredients: Sugar,\nCocoa (5%),, "), ["Sugar", "Cocoa (5%)"]);
  });
});

describe("specificationsFromProduct", () => {
  test("is empty for products saved before specifications existed", () => {
    assert.deepEqual(specificationsFromProduct({}), emptySpecifications());
    assert.deepEqual(specificationsFromProduct({ specifications: null }), emptySpecifications());
  });

  test("reads saved values and falls back to grams for an unknown unit", () => {
    const draft = specificationsFromProduct({
      specifications: { weight: 500, weightUnit: "oz" as never, servings: "2-3 people", ingredients: ["Rice", ""], benefits: ["Gluten free"] },
    });
    assert.equal(draft.weight, "500");
    assert.equal(draft.weightUnit, "g");
    assert.equal(draft.servings, "2-3 people");
    assert.equal(draft.shelfLife, "");
    assert.deepEqual(draft.ingredients, ["Rice"]);
    assert.deepEqual(draft.benefits, ["Gluten free"]);
  });
});

describe("specificationsPayload", () => {
  test("trims, converts the weight and drops blank or repeated items", () => {
    const payload = specificationsPayload({
      weight: " 1.5 ",
      weightUnit: "kg",
      servings: " 4 people ",
      shelfLife: "",
      ingredients: ["Salt", "salt", " Pepper "],
      benefits: ["High in protein", "", "  "],
    });
    assert.deepEqual(payload, {
      weight: 1.5,
      weightUnit: "kg",
      servings: "4 people",
      shelfLife: "",
      ingredients: ["Salt", "Pepper"],
      benefits: ["High in protein"],
    });
  });

  test("sends a blank weight as null", () => {
    assert.equal(specificationsPayload(emptySpecifications()).weight, null);
  });
});

describe("validateSpecifications", () => {
  test("accepts an empty form", () => {
    assert.deepEqual(validateSpecifications(emptySpecifications()), {});
  });

  test("rejects a zero, negative or too large weight", () => {
    for (const weight of ["0", "-1", "1000001", "abc"]) {
      assert.ok(validateSpecifications({ ...emptySpecifications(), weight }).weight, weight);
    }
  });

  test("enforces the backend's list limits", () => {
    const many = Array.from({ length: 21 }, (_, i) => `Benefit ${i}`);
    assert.ok(validateSpecifications({ ...emptySpecifications(), benefits: many }).benefits);
    assert.ok(validateSpecifications({ ...emptySpecifications(), ingredients: ["x".repeat(201)] }).ingredients);
  });
});

test("filledSpecifications counts the filled fields, ignoring blank benefit rows", () => {
  assert.equal(filledSpecifications({ ...emptySpecifications(), weight: "250", benefits: [""] }), 1);
  assert.equal(filledSpecifications({ weight: "1", weightUnit: "l", servings: "2", shelfLife: "6 months", ingredients: ["Water"], benefits: ["Fresh"] }), 5);
});

test("formatSpecWeight", () => {
  assert.equal(formatSpecWeight(1.5, "l"), "1.5 L");
  assert.equal(formatSpecWeight("250", "g"), "250 g");
  assert.equal(formatSpecWeight(null, "g"), "");
});
