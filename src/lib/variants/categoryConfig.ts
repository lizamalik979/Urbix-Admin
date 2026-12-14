/**
 * Per-category settings for the variant editor: attribute presets, the specification template and whether
 * the category sells food (which shows the nutrition section). Categories are managed by admins, so they are
 * matched by keywords in their name rather than exact names: "Chips and Namkeens", "Snacks & Namkeen" and
 * "Namkeen & Bhujia" all get the snacks settings.
 */

export interface AttributePreset {
  label: string;
  name: string;
}

export interface CategoryConfig {
  /** Attribute added for a new product in this category. */
  defaultAttribute: string;
  /** Placeholder for the attribute values input. */
  placeholder: string;
  presets: AttributePreset[];
}

const preset = (name: string, label = `+ ${name}`): AttributePreset => ({ label, name });

export const DEFAULT_PRESETS: AttributePreset[] = [
  preset("Weight"),
  preset("Volume"),
  preset("Flavour"),
  preset("Pack Size"),
  preset("Diet Type"),
];

const CONFIGS: { match: RegExp; config: CategoryConfig }[] = [
  {
    match: /beverage|drink|juice|tea|coffee|water|soda/i,
    config: {
      defaultAttribute: "Volume",
      placeholder: "e.g. 250ml, 500ml, 1L or Pack of 6, Pack of 12",
      presets: [preset("Volume"), preset("Flavour"), preset("Pack Size"), preset("Sugar Level"), preset("Packaging")],
    },
  },
  {
    match: /snack|namkeen|chips|crisps|bhujia|biscuit|cookie|nuts?\b|dry fruit/i,
    config: {
      defaultAttribute: "Weight",
      placeholder: "e.g. 150 g, 250 g or Classic Salted, Peri Peri",
      presets: [preset("Weight"), preset("Flavour"), preset("Pack Size"), preset("Spice Level"), preset("Diet Type")],
    },
  },
  {
    match: /dairy|bakery|milk|curd|cheese|butter|bread|cake|pastr/i,
    config: {
      defaultAttribute: "Weight",
      placeholder: "e.g. 200 g, 500 ml, 1 kg or Full Cream, Toned",
      presets: [preset("Weight", "+ Weight / Volume"), preset("Variant"), preset("Fat Content"), preset("Flavour"), preset("Shelf Life")],
    },
  },
  {
    match: /staple|grocery|atta|rice|grain|pulse|dal|oil|ghee|spice|masala/i,
    config: {
      defaultAttribute: "Weight",
      placeholder: "e.g. 500 g, 1 kg, 5 kg or Organic, Unpolished",
      presets: [preset("Weight"), preset("Variety"), preset("Grade"), preset("Organic"), preset("Pack Size")],
    },
  },
  {
    match: /packaged|ready|instant|noodle|pasta|meal|cereal|sauce|spread/i,
    config: {
      defaultAttribute: "Weight",
      placeholder: "e.g. 70 g, 300 g, 1 kg or Pack of 4, Family Pack",
      presets: [preset("Weight"), preset("Flavour"), preset("Pack Size"), preset("Serves"), preset("Diet Type")],
    },
  },
  {
    match: /sweet|chocolate|candy|candies|gum|mithai|hamper/i,
    config: {
      defaultAttribute: "Weight",
      placeholder: "e.g. 100 g, 250 g, 500 g or Dark, Milk, Gift Box",
      presets: [preset("Weight"), preset("Flavour"), preset("Cocoa %"), preset("Pack Type"), preset("Sugar Level")],
    },
  },
];

/** The category's settings, or null for categories without specific ones. */
export function categoryConfig(category: string): CategoryConfig | null {
  return CONFIGS.find((c) => c.match.test(category))?.config ?? null;
}

/** Food categories show the nutrition section and get the food specification template. */
export function isFoodCategory(category: string): boolean {
  return CONFIGS.some((c) => c.match.test(category)) || /food|fruit|vegetable|meat|fish|egg|frozen|organic/i.test(category);
}

/** Packaged-food labelling keys (FSSAI). */
const FOOD_SPEC_KEYS = [
  "Ingredients",
  "Shelf life",
  "Diet type",
  "Allergens",
  "Storage instructions",
  "Country of origin",
  "FSSAI licence no.",
  "Manufacturer",
];

const GENERAL_SPEC_KEYS = ["Brand", "Material", "Country of origin", "Manufacturer"];

/** The specification keys "Use category template" fills in. */
export function specTemplate(category: string): string[] {
  return isFoodCategory(category) ? FOOD_SPEC_KEYS : GENERAL_SPEC_KEYS;
}

/** Suggested values for some specification keys (offered as a datalist). */
export const SPEC_VALUE_SUGGESTIONS: Record<string, string[]> = {
  "Diet type": ["Veg", "Non-veg", "Vegan", "Egg"],
  "Country of origin": ["India"],
  "Shelf life": ["3 months", "6 months", "9 months", "12 months"],
  "Storage instructions": ["Store in a cool, dry place away from direct sunlight"],
};
