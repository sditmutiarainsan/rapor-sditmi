import React from 'react';

const VARIANT_CLASSES = {
  emerald: 'bg-pastel-mint text-forest-800 border-[#CDE2D3]',
  sky: 'bg-pastel-sky text-cobalt-700 border-[#CEE0EC]',
  amber: 'bg-pastel-sand text-[#7E5D23] border-[#E5D9C2]',
  rose: 'bg-[#FDF0ED] text-[#A8382B] border-[#F4CFC7]',
  slate: 'bg-pastel-cream text-slate-700 border-[#E2E4DE]',
  violet: 'bg-pastel-seafoam text-[#145C52] border-[#CBE3DD]',
};

export function Badge({ children, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function PredikatBadge({ huruf }) {
  const map = {
    A: 'emerald',
    B: 'sky',
    C: 'amber',
    D: 'rose',
  };
  return <Badge variant={map[huruf] || 'slate'}>{huruf || '-'}</Badge>;
}
