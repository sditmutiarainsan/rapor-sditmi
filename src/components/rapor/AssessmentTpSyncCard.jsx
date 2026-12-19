import React, { useState } from 'react';
import { FlaskConical, ExternalLink } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

/**
 * Compact Rapor <-> /anabut TP scope selector.
 * When teacher selects which TPs belong to UH / STS / SAS here,
 * /anabut inherits them automatically without re-picking.
 */
export function AssessmentTpSyncCard({ classId, subjectObj }) {
  const { currentPeriodStore, updateAssessmentTpMapping, navigateRoute } = useRapor();
  const [kind, setKind] = useState('UH');

  if (!subjectObj) return null;

  const allTps = (subjectObj.babs || []).flatMap((b) =>
    (b.tps || []).map((t) => ({ ...t, babNama: b.nama }))
  );
  const mapKey = `${classId}__${subjectObj.kode}`;
  const mappedIds = currentPeriodStore?.assessmentTpMappings?.[mapKey]?.[kind] || [];

  const toggleTp = (tpId) => {
    const cur = new Set(mappedIds);
    if (cur.has(tpId)) cur.delete(tpId);
    else cur.add(tpId);
    updateAssessmentTpMapping(classId, subjectObj.kode, kind, Array.from(cur));
  };

  return (
    <div className="p-4 rounded-2xl bg-pastel-sky border border-[#D9E8F0] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h4 className="text-xs sm:text-sm font-extrabold text-navy-800 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-cobalt-700" />
            Penentuan TP Asesmen (Sinkron Otomatis ke /anabut)
          </h4>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Centang TP yang diujikan pada <b>{kind}</b> agar di halaman <code>/anabut</code> langsung terisi otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-white p-1 rounded-xl border border-[#D7E4F0]">
            {['UH', 'STS', 'SAS'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  kind === k
                    ? 'bg-forest-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-navy-800'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <Button
            size="xs"
            variant="primary"
            icon={ExternalLink}
            onClick={() => navigateRoute('/anabut')}
          >
            Buka /anabut
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {allTps.map((tp) => {
          const checked = mappedIds.includes(tp.id);
          return (
            <label
              key={tp.id}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                checked
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'bg-white text-slate-600 border-[#D7E4F0] hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleTp(tp.id)}
                className="rounded text-primary-600"
              />
              <span>{tp.kode}</span>
            </label>
          );
        })}
        <Badge variant={mappedIds.length > 0 ? 'emerald' : 'slate'}>
          {mappedIds.length > 0
            ? `${mappedIds.length} TP tersinkron untuk ${kind}`
            : `Belum dipilih (dapat dipilih di /anabut)`}
        </Badge>
      </div>
    </div>
  );
}
