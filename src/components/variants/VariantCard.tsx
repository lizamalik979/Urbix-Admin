'use client';

import React, { useEffect, useRef } from 'react';
import type { SectionKey, VariantDraft } from '../../types/variant';
import { visibleIssues } from '../../lib/variants/validation';
import { fieldId, sectionId, useVariantEditor } from './context';
import VariantRowHeader from './VariantRowHeader';
import VariantForm from './VariantForm';

/** The parts of the variant form the error summary can scroll to; anything else lands on the top. */
const SHOWN_SECTIONS: SectionKey[] = ['identity', 'media', 'pricing', 'inventory'];

export interface VariantCardProps {
  variant: VariantDraft;
  index: number;
  dragging: boolean;
  dropTarget: boolean;
  onDragStart: (e: React.DragEvent, card: HTMLElement | null) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
}

/** One variant: its row header, and when expanded its fields. */
export default function VariantCard({ variant, index, dragging, dropTarget, onDragStart, onDragEnd, onDragOver, onDrop }: VariantCardProps) {
  const { state, dispatch, idPrefix, issues, showRequired } = useVariantEditor();
  const ref = useRef<HTMLLIElement>(null);
  const expanded = state.expandedId === variant.id;
  const bodyId = `${idPrefix}-${variant.id}-body`;
  const problems = visibleIssues(issues.byVariant[variant.id], showRequired);

  // The error summary (or a new/duplicated card) asked to show this variant: scroll to the field with the problem
  const focus = state.focus;
  useEffect(() => {
    if (!focus || focus.variantId !== variant.id || !expanded) return;
    const frame = requestAnimationFrame(() => {
      const section = SHOWN_SECTIONS.includes(focus.section) ? focus.section : 'identity';
      document.getElementById(sectionId(idPrefix, variant.id, section))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const field = problems.find((p) => p.section === section)?.field;
      if (field) document.getElementById(fieldId(idPrefix, variant.id, field))?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when a new focus request arrives
  }, [focus?.nonce, expanded]);

  return (
    <li
      ref={ref}
      data-variant={variant.id}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`rounded-lg border bg-canvas transition ${dropTarget ? 'border-primary ring-2 ring-primary/30' : 'border-border'} ${
        dragging ? 'opacity-40' : ''
      } ${problems.length > 0 && !expanded ? 'border-l-4 border-l-status-danger' : ''}`}
    >
      <VariantRowHeader
        variant={variant}
        index={index}
        expanded={expanded}
        bodyId={bodyId}
        onToggle={() => dispatch({ type: 'expand', id: expanded ? null : variant.id })}
        onDragStart={(e) => onDragStart(e, ref.current)}
        onDragEnd={onDragEnd}
      />

      {expanded && (
        <div id={bodyId} className="border-t border-border bg-surface rounded-b-lg px-3 sm:px-5">
          <VariantForm variant={variant} />
        </div>
      )}
    </li>
  );
}
