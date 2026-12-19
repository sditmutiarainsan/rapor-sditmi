import React, { useState, useRef } from 'react';
import { Download, Upload, ClipboardCheck, Calculator, FlaskConical } from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { Button } from '../ui/Button';
import { Badge, PredikatBadge } from '../ui/Badge';
import { SearchInput } from '../ui/FormControls';
import { formatScore, roundNum } from '../../utils/raporCalculations';

function UjianScoreInput({ value, onChange, highlightLow = false }) {
  return (
    <input
      type="number"
      min={0}
      max={100}
      step="any"
      value={value === null || value === undefined ? '' : value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="-"
      className={`w-16 px-2 py-1.5 text-center text-xs font-bold rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${
        highlightLow
          ? 'bg-amber-50 border-amber-300 text-amber-800'
          : 'bg-white border-slate-200 text-navy-800'
      }`}
    />
  );
}

/**
 * Shared panel for inputting & reviewing UTS/STS and UAS/SAS scores
 * along with weighted contributions, KKM check, and predikat inside a subject workflow.
 */
export function MapelUjianPanel({
  classId,
  subjectObj,
  legerRows,
  onDownloadTemplate,
  onImportUpdates,
  onGoRekap,
}) {
  const { currentPeriodStore, updateGradeValue, navigateRoute } = useRapor();
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState('ALL'); // 'ALL' | 'STS' | 'SAS'
  const fileRef = useRef(null);

  if (!subjectObj) return null;

  const wTpRapor = subjectObj.bobot?.formatif ?? 60;
  const wSts = subjectObj.bobot?.sts ?? 20;
  const wSas = subjectObj.bobot?.sas ?? 20;
  const kkm = Number(subjectObj.kkm ?? 65);

  const showSts = viewMode === 'ALL' || viewMode === 'STS';
  const showSas = viewMode === 'ALL' || viewMode === 'SAS';

  const filtered = legerRows.filter(({ student }) => {
    const q = query.trim().toLowerCase();
    return !q || student.nama.toLowerCase().includes(q) || (student.nis || '').includes(q);
  });

  return (
    <div className="space-y-4">
      {/* Info Banner Solid */}
      <div className="p-4 rounded-2xl bg-pastel-sky border border-[#D9E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-extrabold text-navy-800 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-cobalt-700" />
            Input & Rekap Nilai UTS / STS dan UAS / SAS — {subjectObj.nama} ({classId})
          </h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            KKM: <b className="text-navy-800">{kkm}</b> • Bobot Rapor Akhir:{' '}
            <span className="font-bold text-primary-700">Rata-Rata TP {wTpRapor}%</span> +{' '}
            <span className="font-bold text-cobalt-700">UTS/STS {wSts}%</span> +{' '}
            <span className="font-bold text-primary-700">UAS/SAS {wSas}%</span>
            {viewMode === 'STS' && (
              <span className="block text-[11px] text-cobalt-700 font-semibold mt-0.5">
                Catatan: Rapor UTS/STS menggunakan Nilai Murni STS. Persentase {wSts}% dihitung sebagai kontribusi menuju Rapor UAS/SAS.
              </span>
            )}
          </p>
        </div>

        <div className="inline-flex bg-white p-1 rounded-xl border border-[#D7E4F0] shrink-0 self-start lg:self-auto">
          {[
            { id: 'ALL', label: 'UTS/STS & UAS/SAS' },
            { id: 'STS', label: 'Hanya UTS / STS' },
            { id: 'SAS', label: 'Hanya UAS / SAS' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === m.id
                  ? 'bg-forest-800 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Cari nama siswa atau NIS..."
          className="sm:w-64"
        />
        <div className="flex flex-wrap items-center gap-2">
          {onDownloadTemplate && (
            <Button size="xs" variant="outline" icon={Download} onClick={onDownloadTemplate}>
              Template Excel
            </Button>
          )}
          {onImportUpdates && (
            <>
              <Button size="xs" variant="soft" icon={Upload} onClick={() => fileRef.current?.click()}>
                Import Nilai
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={onImportUpdates}
                className="hidden"
              />
            </>
          )}
          <Button size="xs" variant="outline" icon={FlaskConical} onClick={() => navigateRoute('/anabut')}>
            Olah di /anabut
          </Button>
          {onGoRekap && (
            <Button size="xs" variant="primary" icon={Calculator} onClick={onGoRekap}>
              Rekap & Pengalian →
            </Button>
          )}
        </div>
      </div>

      {/* Table Input UTS/STS & UAS/SAS */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] text-[11px] font-bold uppercase tracking-wider text-navy-800">
              <th className="py-3 px-3 text-center w-12">No</th>
              <th className="py-3 px-4 min-w-[200px] sticky left-0 bg-[#EFF5FB] z-10 border-r border-[#D7E4F0]">
                Nama Peserta Didik
              </th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Rata-Rata TP</th>
              {showSts && (
                <>
                  <th className="py-3 px-3 text-center bg-pastel-sky text-cobalt-800 whitespace-nowrap">
                    Input UTS / STS
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F4F9FC] text-cobalt-700 whitespace-nowrap">
                    × {wSts}%
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F4F9FC] whitespace-nowrap">
                    Pred STS
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F4F9FC] whitespace-nowrap">
                    Ket STS
                  </th>
                </>
              )}
              {showSas && (
                <>
                  <th className="py-3 px-3 text-center bg-pastel-mint text-forest-800 whitespace-nowrap">
                    Input UAS / SAS
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F5FAF6] text-primary-700 whitespace-nowrap">
                    × {wSas}%
                  </th>
                  <th className="py-3 px-3 text-center bg-pastel-mint text-navy-800 whitespace-nowrap">
                    Rapor SAS
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F5FAF6] whitespace-nowrap">
                    Pred SAS
                  </th>
                  <th className="py-3 px-3 text-center bg-[#F5FAF6] whitespace-nowrap">
                    Ket SAS
                  </th>
                </>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#EDF3F9] text-xs sm:text-sm">
            {filtered.map(({ student, subjectResults }) => {
              const raw = currentPeriodStore.grades?.[student.id]?.[subjectObj.kode] || {};
              const res = subjectResults[subjectObj.kode];
              const kaliSts = res?.sts !== null ? roundNum(res.sts * (wSts / 100), 2) : null;
              const kaliSas = res?.sas !== null ? roundNum(res.sas * (wSas / 100), 2) : null;

              return (
                <tr key={student.id} className="hover:bg-[#F8FBFE]">
                  <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                    {student.no}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-navy-800 sticky left-0 bg-white border-r border-[#EDF3F9]">
                    {student.nama}
                  </td>
                  <td className="py-2.5 px-3 text-center font-semibold text-slate-700">
                    {formatScore(res?.rataRataTP, 2)}
                  </td>

                  {showSts && (
                    <>
                      <td className="py-2 px-3 text-center bg-[#F4F9FC]">
                        <UjianScoreInput
                          value={raw.sts}
                          highlightLow={raw.sts !== null && raw.sts !== undefined && raw.sts !== '' && Number(raw.sts) < kkm}
                          onChange={(val) =>
                            updateGradeValue(student.id, subjectObj.kode, 'sts', null, val)
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-cobalt-700 bg-white">
                        {formatScore(kaliSts, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-center bg-white">
                        <PredikatBadge huruf={res?.predikatSTS?.huruf} />
                      </td>
                      <td className="py-2.5 px-3 text-center bg-white whitespace-nowrap">
                        <Badge variant={res?.ketSTS === 'Tuntas' ? 'emerald' : res?.ketSTS === 'Perlu Bimbingan' ? 'amber' : 'slate'}>
                          {res?.ketSTS || '-'}
                        </Badge>
                      </td>
                    </>
                  )}

                  {showSas && (
                    <>
                      <td className="py-2 px-3 text-center bg-[#F5FAF6]">
                        <UjianScoreInput
                          value={raw.sas}
                          highlightLow={raw.sas !== null && raw.sas !== undefined && raw.sas !== '' && Number(raw.sas) < kkm}
                          onChange={(val) =>
                            updateGradeValue(student.id, subjectObj.kode, 'sas', null, val)
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-primary-700 bg-white">
                        {formatScore(kaliSas, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold text-navy-800 bg-pastel-mint">
                        {formatScore(res?.nilaiRaporSAS, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-center bg-white">
                        <PredikatBadge huruf={res?.predikatSAS?.huruf} />
                      </td>
                      <td className="py-2.5 px-3 text-center bg-white whitespace-nowrap">
                        <Badge variant={res?.ketSAS === 'Tuntas' ? 'emerald' : res?.ketSAS === 'Perlu Bimbingan' ? 'amber' : 'slate'}>
                          {res?.ketSAS || '-'}
                        </Badge>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
