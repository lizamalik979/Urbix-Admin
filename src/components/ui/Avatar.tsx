'use client';

import React from 'react';

/** "Liza Malik" → "LM"; falls back to the first letter of an email. */
export const initialsOf = (name?: string | null, email?: string | null): string => {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[words.length - 1][0]}`;
  if (words.length === 1) return words[0].slice(0, 2);
  return (email || '?')[0];
};

export interface AvatarProps {
  name?: string | null;
  email?: string | null;
  className?: string;
}

/** Initials in a Sand circle. Decorative: the name is always shown next to it. */
export const Avatar = ({ name, email, className = '' }: AvatarProps) => (
  <span className={`avatar ${className}`} aria-hidden="true">
    {initialsOf(name, email)}
  </span>
);

export default Avatar;
