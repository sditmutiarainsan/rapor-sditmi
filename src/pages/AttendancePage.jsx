import React, { useState, useEffect, useRef } from 'react';
import { CalendarCheck, Download, Upload } from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/FormControls';
import { PageTransition } from '../components/ui/PageTransition';
import { MONTHS_GANJIL, MONTHS_GENAP } from '../utils/raporCalculations';
import { exportAbsensiTemplateXlsx, importAbsensiXlsx } from '../utils/raporTemplatesHelper';

export function AttendancePage() {
  const {
    activeClassId,
    effectiveAcademic,
    currentPeriodStore,
    leger,
    updateAbsensi,
    bulkImportAbsensi,
    addToast,
  } = useRapor();
  const [semesterView, setSemesterView] = useState(
    effectiveAcademic.semester === 'Genap' ? 'genap' : 'ganjil'
  );
  const [query, setQuery] = useState('');
  const importRef = useRef(null);

  useEffect(() => {
    setSemesterView(effectiveAcademic.semester === 'Genap' ? 'genap' : 'ganjil');
  }, [effectiveAcademic.semester]);

  const months = semesterView === 'ganjil' ? MONTHS_GANJIL : MONTHS_GENAP;

  const filteredRows = leger.rows.filter(({ student }) => {
    const q = query.trim().toLowerCase();
    return !q || student.nama.toLowerCase().includes(q) || (student.nis || '').includes(q);
  });

  return (
    <PageTransition className="space-y-5">
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={CalendarCheck}
            subtitle={`Rekap Sakit (S), Izin (I), Alpha (A) bulanan — ${activeClassId}`}
          >
            1. Kehadiran per Bulan ({activeClassId})
          </CardTitle>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setSemesterView('ganjil')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                semesterView === 'ganjil'
                  ? 'bg-white text-primary-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Smt Ganjil (Jul–Des)
            </button>
            <button
              type="button"
              onClick={() => setSemesterView('genap')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                semesterView === 'genap'
                  ? 'bg-white text-primary-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Smt Genap (Jan–Jun)
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Cari nama siswa..."
              className="sm:w-72"
            />
            <p className="text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Triwulan 1</span> masuk ke Rapor STS •{' '}
              <span className="font-semibold text-slate-700">Triwulan 2</span> masuk ke Rapor SAS.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="xs"
                variant="outline"
                icon={Download}
                onClick={() => {
                  exportAbsensiTemplateXlsx({
                    classId: activeClassId,
                    students: leger.rows.map((r) => r.student),
                    absensiMap: currentPeriodStore.absensi,
                    semester: semesterView === 'genap' ? 'Genap' : 'Ganjil',
                  });
                  addToast(`Template Kehadiran ${activeClassId} berhasil diunduh.`, 'success');
                }}
              >
                Template Excel
              </Button>
              <Button
                size="xs"
                variant="soft"
                icon={Upload}
                onClick={() => importRef.current?.click()}
              >
                Import Excel
              </Button>
              <input
                ref={importRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const { updates, matchedCount } = await importAbsensiXlsx(file, {
                      students: leger.rows.map((r) => r.student),
                      semester: semesterView === 'genap' ? 'Genap' : 'Ganjil',
                    });
                    if (matchedCount === 0) addToast('Tidak ada siswa yang cocok.', 'error');
                    else bulkImportAbsensi(updates);
                  } catch (err) {
                    addToast(err.message, 'error');
                  }
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th rowSpan={2} className="py-2.5 px-3 text-center w-10">
                    No
                  </th>
                  <th rowSpan={2} className="py-2.5 px-4 min-w-[190px] sticky left-0 bg-slate-50 z-10">
                    Nama Peserta Didik
                  </th>
                  {months.map((m) => (
                    <th key={m} colSpan={3} className="py-2 px-2 text-center border-l border-slate-200/70">
                      {m}
                    </th>
                  ))}
                  <th
                    colSpan={3}
                    className="py-2 px-2 text-center border-l border-slate-200 bg-primary-50/60 text-primary-800"
                  >
                    Total
                  </th>
                </tr>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-bold text-slate-400">
                  {months.map((m) => (
                    <React.Fragment key={`${m}-sub`}>
                      <th className="py-1.5 px-1.5 text-center border-l border-slate-200/70">S</th>
                      <th className="py-1.5 px-1.5 text-center">I</th>
                      <th className="py-1.5 px-1.5 text-center">A</th>
                    </React.Fragment>
                  ))}
                  <th className="py-1.5 px-2 text-center border-l border-slate-200 bg-primary-50/60 text-primary-700">
                    S
                  </th>
                  <th className="py-1.5 px-2 text-center bg-primary-50/60 text-primary-700">I</th>
                  <th className="py-1.5 px-2 text-center bg-primary-50/60 text-primary-700">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRows.map(({ student }) => {
                  const stAbs = currentPeriodStore.absensi?.[student.id] || {};
                  const total = months.reduce(
                    (acc, m) => {
                      const e = stAbs[m] || {};
                      acc.s += Number(e.s || 0);
                      acc.i += Number(e.i || 0);
                      acc.a += Number(e.a || 0);
                      return acc;
                    },
                    { s: 0, i: 0, a: 0 }
                  );
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-center font-semibold text-slate-500">
                        {student.no}
                      </td>
                      <td className="py-2 px-4 font-bold text-slate-800 sticky left-0 bg-white">
                        {student.nama}
                      </td>
                      {months.map((m) => {
                        const entry = stAbs[m] || { s: 0, i: 0, a: 0 };
                        return ['s', 'i', 'a'].map((field, idx) => (
                          <td
                            key={`${m}-${field}`}
                            className={`py-1.5 px-1 text-center ${
                              idx === 0 ? 'border-l border-slate-100' : ''
                            }`}
                          >
                            <input
                              type="number"
                              min={0}
                              value={entry[field] || 0}
                              onChange={(e) => updateAbsensi(student.id, m, field, e.target.value)}
                              className={`w-10 py-1 text-center rounded-lg border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${
                                entry[field] > 0
                                  ? 'bg-amber-50 border-amber-200 text-amber-800 font-bold'
                                  : 'bg-white border-slate-200/80 text-slate-500'
                              }`}
                            />
                          </td>
                        ));
                      })}
                      <td className="py-2 px-2 text-center font-extrabold text-primary-700 border-l border-slate-200 bg-primary-50/30">
                        {total.s}
                      </td>
                      <td className="py-2 px-2 text-center font-extrabold text-primary-700 bg-primary-50/30">
                        {total.i}
                      </td>
                      <td className="py-2 px-2 text-center font-extrabold text-primary-700 bg-primary-50/30">
                        {total.a}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageTransition>
  );
}
