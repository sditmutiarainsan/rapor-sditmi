import React from 'react';
import { motion } from 'framer-motion';

export function Card({ children, className = '', hover = false, ...props }) {
  const Component = hover ? motion.div : 'div';
  const motionProps = hover
    ? { whileHover: { y: -2 }, transition: { duration: 0.18, ease: 'easeOut' } }
    : {};

  const hasCustomBg = /(?:^|\s)bg-/.test(className);
  const hasCustomBorder = /(?:^|\s)border-/.test(className);

  return (
    <Component
      className={`${hasCustomBg ? '' : 'bg-white'} rounded-2xl ${
        hasCustomBorder ? '' : 'border border-[#E5E8E3]'
      } shadow-card ${className}`}
      {...motionProps}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ children, className = '' }) {
  return (
    <div className={`px-5 py-4 border-b border-[#EEF0EC] flex items-center justify-between gap-3 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({ children, subtitle, icon: Icon, className = '' }) {
  return (
    <div className={`flex items-center gap-3 min-w-0 ${className}`}>
      {Icon && (
        <div className="w-9 h-9 rounded-xl bg-pastel-mint text-primary-600 border border-[#DCEADF] flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" />
        </div>
      )}
      <div className="min-w-0">
        <h3 className="text-sm sm:text-base font-extrabold text-navy-800 truncate">{children}</h3>
        {subtitle && <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
