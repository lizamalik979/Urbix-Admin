'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import { displayTitle } from '../../../lib/variants/model';
import SectionShell from '../SectionShell';
import ImagePicker from '../ImagePicker';
import { useVariantForm } from './useVariantForm';

export default function MediaSection({ variant }: { variant: VariantDraft }) {
  const { state, dispatch, images, onUploadImages, set, error, fid } = useVariantForm(variant);
  return (
    <SectionShell variant={variant} section="media" description="Picked from the product images above, in order.">
      <ImagePicker
        id={fid('imageIds')}
        variantName={displayTitle(variant, state.attributes)}
        images={images}
        selected={variant.imageIds}
        onChange={(imageIds) => set({ imageIds })}
        onUpload={(files) => dispatch({ type: 'addImages', id: variant.id, refs: onUploadImages(files) })}
        error={error('imageIds')}
      />
    </SectionShell>
  );
}
