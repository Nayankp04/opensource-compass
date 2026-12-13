import React from 'react';
import { motion } from 'framer-motion';

export function FloatingCard({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay }}
      className={`glass-card rounded-2xl px-3.5 py-2.5 shadow-xl ${className}`}
    >
      {children}
    </motion.div>
  );
}
