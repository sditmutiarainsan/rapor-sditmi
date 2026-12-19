import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '../ui/Button';
import { printLandscapeTable } from '../../utils/landscapePrintHelper';

/**
 * Compact inline print control for wide Rekap & Leger tables:
 * - Paper selector: A4 Landscape (297x210mm) | F4 Landscape (330x215mm)
 * - Automatically fits 1 page if readable, or splits into 2 pages when tall/cramped.
 */
export function LandscapePrintControl({
  tableRef,
  school,
  title,
  subtitle,
  waliName,
  tanggal,
  showSignatures = true,
}) {
  const [paperSize, setPaperSize] = useState('A4');

  const handlePrint = () => {
    const el = tableRef?.current;
    if (!el) return;
    printLandscapeTable({
      tableEl: el,
      school,
      title,
      subtitle,
      paperSize,
      waliName,
      tanggal,
      showSignatures,
    });
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#EFF5FB] border border-[#D7E4F0] rounded-xl p-1 no-print">
      <div className="inline-flex bg-white rounded-lg border border-[#D7E4F0] p-0.5">
        {['A4', 'F4'].map((sz) => (
          <button
            key={sz}
            type="button"
            onClick={() => setPaperSize(sz)}
            title={sz === 'A4' ? 'Kertas A4 Landscape (297×210 mm)' : 'Kertas F4 / Folio Landscape (330×215 mm)'}
            className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all ${
              paperSize === sz
                ? 'bg-forest-800 text-white'
                : 'text-slate-600 hover:text-navy-800'
            }`}
          >
            {sz}
          </button>
        ))}
      </div>

      <Button size="xs" variant="primary" icon={Printer} onClick={handlePrint}>
        PDF Landscape
      </Button>
    </div>
  );
}
