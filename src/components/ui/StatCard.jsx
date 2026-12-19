import React from 'react';
import { motion } from 'framer-motion';

const COLOR_MAP = {
  emerald: {
    card: 'bg-pastel-mint border-[#DCEADF]',
    iconBg: 'bg-white text-primary-600 border border-[#DCEADF]',
  },
  sky: {
    card: 'bg-pastel-sky border-[#D9E8F0]',
    iconBg: 'bg-white text-cobalt-600 border border-[#D9E8F0]',
  },
  amber: {
    card: 'bg-pastel-sand border-[#EAE1CF]',
    iconBg: 'bg-white text-[#8C6A2E] border border-[#EAE1CF]',
  },
  violet: {
    card: 'bg-pastel-seafoam border-[#D6EAE5]',
    iconBg: 'bg-white text-[#16685C] border border-[#D6EAE5]',
  },
};

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'emerald', delay = 0 }) {
  const palette = COLOR_MAP[accent] || COLOR_MAP.emerald;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
      className={`rounded-2xl border shadow-card p-5 flex items-start justify-between gap-4 hover:shadow-soft transition-shadow ${palette.card}`}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="text-2xl sm:text-3xl font-extrabold text-navy-800 mt-1.5 tracking-tight">{value}</p>
        {subtitle && <p className="text-xs text-slate-600 mt-1.5 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`w-11 h-11 rounded-2xl ${palette.iconBg} flex items-center justify-center shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </motion.div>
  );
}
