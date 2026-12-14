'use client';

import React, { type HTMLAttributes } from 'react';

export type CardVariant = 'default' | 'canvas' | 'muted' | 'dark' | 'tertiary' | 'brand';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  hoverLift?: boolean;
}

const variantStyles: Record<CardVariant, string> = {
  default: 'card',
  canvas: 'card bg-canvas',
  muted: 'card-muted',
  dark: 'card-tertiary',
  tertiary: 'card-tertiary',
  brand: 'card-brand',
};

export const Card = ({
  children,
  variant = 'default',
  hoverLift = false,
  className = '',
  ...props
}: CardProps) => {
  const liftStyles = hoverLift ? 'card-hover' : 'transition-colors';

  return (
    <div
      className={`${
        variantStyles[variant] || variantStyles.default
      } ${liftStyles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

type SectionProps = HTMLAttributes<HTMLDivElement>;

export const CardHeader = ({ children, className = '', ...props }: SectionProps) => (
  <div
    className={`card-header ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const CardBody = ({ children, className = '', ...props }: SectionProps) => (
  <div className={`card-body ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter = ({ children, className = '', ...props }: SectionProps) => (
  <div
    className={`card-footer ${className}`}
    {...props}
  >
    {children}
  </div>
);

export default Card;
