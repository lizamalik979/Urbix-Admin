import type { SectionKey, VariantAttribute, VariantDraft, VariantEditorState } from "../../types/variant";
import {
  type BulkPatch,
  applySectionToAll,
  bulkEdit,
  clearOptionValue,
  createAttribute,
  createVariant,
  ensureSingleDefault,
  insertDuplicate,
  moveVariant,
  pruneImages,
  removeVariant,
  setDefault,
  withAutoTitle,
} from "./model";
import { ensureProductVariant, generateWithProduct } from "./productVariant";

/**
 * The variant editor's single reducer: attributes, variants and the bit of UI state other parts of the page
 * need (which card is open, which rows are ticked, where the error summary wants to scroll). Every case is a
 * pure function of the state, mostly delegating to the helpers in model.ts.
 */

export type VariantEditorAction =
  | { type: "reset"; state: VariantEditorState }
  | { type: "addAttribute"; name?: string }
  | { type: "removeAttribute"; attributeId: string }
  | { type: "renameAttribute"; attributeId: string; name: string }
  | { type: "addAttributeValue"; attributeId: string; value: string }
  | { type: "removeAttributeValue"; attributeId: string; value: string }
  | { type: "generate"; coverImageId?: string }
  | { type: "addVariant"; coverImageId?: string }
  | { type: "updateVariant"; id: string; patch: Partial<VariantDraft> }
  | { type: "setOptionValue"; id: string; attributeId: string; value: string }
  /** Picks one of the product's own options (variant 1), starting its variant if needed. */
  | { type: "setProductOption"; attributeId: string; value: string }
  | { type: "setTitle"; id: string; title: string }
  | { type: "duplicate"; id: string }
  | { type: "remove"; id: string }
  | { type: "move"; id: string; toIndex: number }
  | { type: "setDefault"; id: string }
  | { type: "applySection"; id: string; section: SectionKey }
  | { type: "bulkEdit"; patch: BulkPatch }
  | { type: "toggleSelect"; id: string }
  /** `ids` limits "select all" to those variants (the extra ones; the product's has no checkbox). */
  | { type: "selectAll"; selected: boolean; ids?: string[] }
  | { type: "expand"; id: string | null }
  | { type: "focus"; id: string; section: SectionKey }
  | { type: "addImages"; id: string; refs: string[] }
  | { type: "pruneImages"; knownRefs: string[] };

export function createEditorState(attributes: VariantAttribute[] = [], variants: VariantDraft[] = []): VariantEditorState {
  return { attributes, variants: ensureSingleDefault(variants), expandedId: null, selectedIds: [], focus: null };
}

const retitle = (variants: VariantDraft[], attributes: VariantAttribute[]) => variants.map((v) => withAutoTitle(v, attributes));

const mapVariant = (state: VariantEditorState, id: string, fn: (v: VariantDraft) => VariantDraft): VariantEditorState => ({
  ...state,
  variants: state.variants.map((v) => (v.id === id ? fn(v) : v)),
});

export function variantEditorReducer(state: VariantEditorState, action: VariantEditorAction): VariantEditorState {
  switch (action.type) {
    case "reset":
      return action.state;

    // ---- Attributes ----
    case "addAttribute":
      return { ...state, attributes: [...state.attributes, createAttribute(action.name ?? "")] };

    case "removeAttribute": {
      const attributes = state.attributes.filter((a) => a.id !== action.attributeId);
      const variants = state.variants.map((v) => {
        if (!(action.attributeId in v.optionValues)) return v;
        const optionValues = { ...v.optionValues };
        delete optionValues[action.attributeId];
        return { ...v, optionValues };
      });
      return { ...state, attributes, variants: retitle(variants, attributes) };
    }

    case "renameAttribute": {
      const attributes = state.attributes.map((a) => (a.id === action.attributeId ? { ...a, name: action.name } : a));
      return { ...state, attributes, variants: retitle(state.variants, attributes) };
    }

    case "addAttributeValue": {
      const value = action.value.trim();
      if (!value) return state;
      return {
        ...state,
        attributes: state.attributes.map((a) =>
          a.id !== action.attributeId || a.values.some((x) => x.trim().toLowerCase() === value.toLowerCase())
            ? a
            : { ...a, values: [...a.values, value] }
        ),
      };
    }

    case "removeAttributeValue": {
      const attributes = state.attributes.map((a) =>
        a.id === action.attributeId ? { ...a, values: a.values.filter((v) => v !== action.value) } : a
      );
      return { ...state, attributes, variants: clearOptionValue(state.variants, attributes, action.attributeId, action.value) };
    }

    // ---- Variants ----
    case "generate": {
      // The product is variant 1 (lib/variants/productVariant.ts): it takes a combination first if it has none
      const { variants } = generateWithProduct(state.attributes, state.variants, { coverImageId: action.coverImageId });
      if (variants === state.variants) return state;
      return { ...state, variants, expandedId: state.variants.length <= 1 ? variants[1]?.id ?? null : state.expandedId };
    }

    case "addVariant": {
      const fresh = createVariant({ imageIds: action.coverImageId ? [action.coverImageId] : [] });
      return { ...state, variants: ensureSingleDefault([...ensureProductVariant(state.variants), fresh]), expandedId: fresh.id };
    }

    case "setProductOption": {
      const started = { ...state, variants: ensureProductVariant(state.variants) };
      return variantEditorReducer(started, { type: "setOptionValue", id: started.variants[0].id, attributeId: action.attributeId, value: action.value });
    }

    case "updateVariant":
      return mapVariant(state, action.id, (v) => ({ ...v, ...action.patch }));

    case "setOptionValue": {
      // A value typed on the variant that the attribute doesn't have yet is added to it (an existing one keeps
      // its spelling: "100 GMS" picks "100 gms")
      const typed = action.value.trim();
      const attr = state.attributes.find((a) => a.id === action.attributeId);
      const existing = attr?.values.find((x) => x.trim().toLowerCase() === typed.toLowerCase());
      const value = existing ?? typed;
      const attributes =
        attr && typed && !existing
          ? state.attributes.map((a) => (a.id === attr.id ? { ...a, values: [...a.values, typed] } : a))
          : state.attributes;
      return {
        ...mapVariant({ ...state, attributes }, action.id, (v) =>
          withAutoTitle({ ...v, optionValues: { ...v.optionValues, [action.attributeId]: value } }, attributes)
        ),
      };
    }

    case "setTitle":
      // A blank title means the variant uses the product name
      return mapVariant(state, action.id, (v) => ({ ...v, title: action.title, titleEdited: action.title.trim() !== "" }));

    case "duplicate": {
      const variants = insertDuplicate(state.variants, action.id, state.attributes);
      if (variants === state.variants) return state;
      const at = variants.findIndex((v) => v.id === action.id);
      return { ...state, variants, expandedId: variants[at + 1].id };
    }

    case "remove":
      return {
        ...state,
        variants: removeVariant(state.variants, action.id),
        selectedIds: state.selectedIds.filter((id) => id !== action.id),
        expandedId: state.expandedId === action.id ? null : state.expandedId,
      };

    case "move":
      // Nothing moves above the product's own variant
      return {
        ...state,
        variants: moveVariant(state.variants, action.id, action.id === state.variants[0]?.id ? action.toIndex : Math.max(1, action.toIndex)),
      };

    case "setDefault":
      return { ...state, variants: setDefault(state.variants, action.id) };

    case "applySection":
      return { ...state, variants: applySectionToAll(state.variants, action.id, action.section) };

    case "bulkEdit":
      return { ...state, variants: bulkEdit(state.variants, state.selectedIds, action.patch) };

    // ---- Selection & UI ----
    case "toggleSelect":
      return {
        ...state,
        selectedIds: state.selectedIds.includes(action.id)
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id],
      };

    case "selectAll":
      return { ...state, selectedIds: action.selected ? action.ids ?? state.variants.map((v) => v.id) : [] };

    case "expand":
      return { ...state, expandedId: action.id };

    case "focus":
      return {
        ...state,
        expandedId: action.id,
        focus: { variantId: action.id, section: action.section, nonce: (state.focus?.nonce ?? 0) + 1 },
      };

    // ---- Images ----
    case "addImages":
      return mapVariant(state, action.id, (v) => ({
        ...v,
        imageIds: [...v.imageIds, ...action.refs.filter((r) => !v.imageIds.includes(r))],
      }));

    case "pruneImages": {
      const variants = pruneImages(state.variants, action.knownRefs);
      return variants === state.variants ? state : { ...state, variants };
    }
  }
}
