import React from 'react';
import { motion } from 'framer-motion';

const VARIANTS = {
  primary:
    'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:brightness-95 shadow-sm border border-black/10',
  secondary:
    'bg-primary-500 text-white hover:bg-primary-600 shadow-sm border border-primary-500',
  outline:
    'bg-white text-navy-800 hover:bg-pastel-cream border border-[#D8DDD7] shadow-sm',
  ghost: 'bg-transparent text-slate-600 hover:bg-pastel-mint border border-transparent',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 shadow-sm border border-rose-600',
  soft: 'bg-pastel-mint text-forest-800 hover:bg-primary-100 border border-[#D5E6DA]',
};

const SIZES = {
  xs: 'px-2.5 py-1.5 text-xs',
  sm: 'px-3 py-2 text-xs sm:text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm sm:text-base',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  className = '',
  disabled = false,
  ...props
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.98 }}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
      {IconRight && <IconRight className="w-4 h-4 shrink-0" />}
    </motion.button>
  );
}
