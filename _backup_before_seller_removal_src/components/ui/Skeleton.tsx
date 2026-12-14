'use client';

import React, { type CSSProperties, type HTMLAttributes } from 'react';

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  width?: number | string;
  height?: number | string;
}

export const Skeleton = ({
  variant = 'rectangular', // 'text' | 'circular' | 'rectangular' | 'card'
  width,
  height,
  className = '',
  ...props
}: SkeletonProps) => {
  const baseClasses = 'skeleton-shimmer dark:bg-neutral-900 rounded-sm';

  const style: CSSProperties = {};
  if (width) style.width = typeof width === 'number' ? `${width}px` : width;
  if (height) style.height = typeof height === 'number' ? `${height}px` : height;

  if (variant === 'circular') {
    return (
      <div
        className={`${baseClasses} rounded-full shrink-0 ${className}`}
        style={{ ...style, width: width || height || '40px', height: height || width || '40px' }}
        {...props}
      />
    );
  }

  if (variant === 'text') {
    return (
      <div
        className={`${baseClasses} h-3.5 my-1 rounded-xs ${className}`}
        style={style}
        {...props}
      />
    );
  }

  if (variant === 'card') {
    return (
      <div
        className={`border border-neutral-200 dark:border-neutral-850 rounded-xl p-4 bg-white dark:bg-neutral-950 space-y-3 ${className}`}
        {...props}
      >
        <div className="skeleton-shimmer dark:bg-neutral-900 h-48 w-full rounded-md" />
        <div className="skeleton-shimmer dark:bg-neutral-900 h-4 w-3/4 rounded-xs" />
        <div className="skeleton-shimmer dark:bg-neutral-900 h-3 w-1/2 rounded-xs" />
      </div>
    );
  }

  return (
    <div
      className={`${baseClasses} ${className}`}
      style={style}
      {...props}
    />
  );
};

export default Skeleton;
