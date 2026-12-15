import React from 'react';

export function TiltCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  return <div className={className}>{children}</div>;
}
