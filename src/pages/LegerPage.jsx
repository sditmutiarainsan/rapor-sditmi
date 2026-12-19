import React, { useState, useRef } from 'react';
import { Table2, Download, Upload, ArrowUpDown, FileCheck2, ShieldCheck, CheckCircle2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/FormControls';
import { PredikatBadge } from '../components/ui/Badge';
import { PageTransition } from '../components/ui/PageTransition';
import { LandscapePrintControl } from '../components/rapor/LandscapePrintControl';
import { DownloadAllAssessmentsButton } from '../components/rapor/DownloadAllAssessmentsCard';
import { formatScore } from '../utils/raporCalculations';

export function LegerPage({ onNavigate }) {
  const {
    data,
    activeClassId,
    activeUser,
    effectiveAcademic,
    leger,
    activeSubPeriode,
    setActiveSubPeriode,
    currentPeriodStore,
    updateCatatanOverride,
    setSelectedStudentId,
    approveRaporWali,
    approveAllClassWali,
    approveRaporKepsek,
    approveAllClassKepsek,
    isSuperadminBase,
    addToast,
  } = useRapor();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('no');
  const tableRef = useRef(null);
  const importCsvRef = useRef(null);

  const clsObj = data.classes.find((c) => c.id === activeClassId);
  const waliObj = data.users.find((u) => u.id === clsObj?.waliKelasId);

  const isSTS = activeSubPeriode === 'STS';
  const readOnly = activeUser?.role === 'kepala_sekolah';
  const canWaliAcc = activeUser?.role === 'wali_kelas' || isSuperadminBase;
  const canKepsekAcc = activeUser?.role === 'kepala_sekolah' || isSuperadminBase;
  const subjects = leger.subjects;

  const rows = [...leger.rows]
    .filter(({ student }) => {
      const q = query.trim().toLowerCase();
      return !q || student.nama.toLowerCase().includes(q) || (student.nis || '').includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'rank') {
        return isSTS ? a.rankSTS - b.rankSTS : a.rankSAS - b.rankSAS;
      }
      if (sortBy === 'nama') {
        return a.student.nama.localeCompare(b.student.nama);
      }
      return a.student.no - b.student.no;
    });

  const safeCsvCell = (v) => {
    const s = String(v ?? '').replace(/"/g, '""');
    const escaped = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${escaped}"`;
  };

  const handleImportCsvCatatan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      const headerIdx = rawRows.findIndex((r) =>
        r.some((c) => String(c || '').toUpperCase().includes('NAMA PESERTA'))
      );
      if (headerIdx < 0) {
        addToast('Header CSV Leger tidak dikenali.', 'error');
        e.target.value = '';
        return;
      }
      const headers = rawRows[headerIdx].map((h) => String(h || '').trim().toUpperCase());
      const colNis = headers.indexOf('NIS');
      const colNisn = headers.indexOf('NISN');
      const colNama = headers.findIndex((h) => h.includes('NAMA PESERTA'));
      const colCatatan = headers.findIndex((h) => h.includes('CATATAN WALAS'));
      if (colCatatan < 0) {
        addToast('Kolom CATATAN WALAS tidak ditemukan pada file CSV/Excel.', 'error');
        e.target.value = '';
        return;
      }
      let updated = 0;
      for (let i = headerIdx + 1; i < rawRows.length; i++) {
        const row = rawRows[i] || [];
        const nis = colNis >= 0 ? String(row[colNis] || '').replace(/^'/, '').trim() : '';
        const nisn = colNisn >= 0 ? String(row[colNisn] || '').replace(/^'/, '').trim() : '';
        const nama = colNama >= 0 ? String(row[colNama] || '').replace(/^'/, '').trim() : '';
        const cat = String(row[colCatatan] || '').replace(/^'/, '').trim();
        const found = leger.rows.find(
          (r) =>
            (nisn && String(r.student.nisn || '').trim() === nisn) ||
            (nis && String(r.student.nis || '').trim() === nis) ||
            (nama && r.student.nama.trim().toLowerCase() === nama.toLowerCase())
        );
        if (found) {
          updateCatatanOverride(found.student.id, activeSubPeriode, cat);
          updated += 1;
        }
      }
      addToast(`Catatan Wali Kelas dari CSV/Excel diimpor untuk ${updated} siswa.`, 'success');
    } catch (err) {
      addToast(`Gagal import CSV: ${err?.message || 'Error'}`, 'error');
    }
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const headers = [
      'NO',
      'NISN',
      'NIS',
      'NAMA PESERTA DIDIK',
      ...subjects.map((s) => `${s.kode} (${activeSubPeriode})`),
      'JUMLAH',
      'RATA-RATA',
      'PREDIKAT',
      'PERINGKAT',
      'S',
      'I',
      'A',
      'CATATAN WALAS',
    ];

    const lines = rows.map((r) => {
      const abs = isSTS ? r.absensiSummary.triwulan1 : r.absensiSummary.triwulan2;
      const vals = subjects.map((s) => {
        const res = r.subjectResults[s.kode];
        return isSTS ? res?.sts ?? '' : res?.nilaiRaporSAS ?? '';
      });
      return [
        r.student.no,
        safeCsvCell(r.student.nisn),
        safeCsvCell(r.student.nis),
        safeCsvCell(r.student.nama),
        ...vals,
        isSTS ? r.totalSTS : r.totalSAS,
        isSTS ? r.avgSTS : r.avgSAS,
        safeCsvCell(isSTS ? r.predikatSTS.huruf : r.predikatSAS.huruf),
        isSTS ? r.rankSTS : r.rankSAS,
        abs.s,
        abs.i,
        abs.a,
        safeCsvCell(isSTS ? r.catatanSTS : r.catatanSAS),
      ].join(',');
    });

    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LEGER_${activeSubPeriode}_${activeClassId.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast(`Leger ${activeSubPeriode} ${activeClassId} berhasil diekspor.`, 'success');
  };

  return (
    <PageTransition className="space-y-5">
      <Card>
        <CardHeader className="flex-col md:flex-row md:items-center">
          <CardTitle
            icon={Table2}
            subtitle={`Rekapitulasi nilai, peringkat & catatan wali kelas — ${activeClassId}`}
          >
            Leger {activeSubPeriode} — {activeClassId}
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              {['STS', 'SAS'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActiveSubPeriode(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeSubPeriode === p
                      ? 'bg-white text-primary-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Leger {p}
                </button>
              ))}
            </div>
            {canWaliAcc && (
              <Button
                size="sm"
                variant="soft"
                icon={CheckCircle2}
                onClick={() => approveAllClassWali(activeClassId, activeSubPeriode)}
              >
                ACC Wali Semua
              </Button>
            )}
            {canKepsekAcc && (
              <Button
                size="sm"
                variant="primary"
                icon={ShieldCheck}
                onClick={() => approveAllClassKepsek(activeClassId, activeSubPeriode)}
              >
                ACC Kepsek Semua
              </Button>
            )}
            <Button size="sm" variant="outline" icon={Download} onClick={handleExportCsv}>
              Export CSV
            </Button>
            <Button size="sm" variant="soft" icon={Upload} onClick={() => importCsvRef.current?.click()}>
              Import Catatan CSV
            </Button>
            <input
              ref={importCsvRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleImportCsvCatatan}
              className="hidden"
            />
            <DownloadAllAssessmentsButton
              classId={activeClassId}
              size="sm"
              variant="outline"
              label="Arsip ZIP (PDF)"
            />
            <LandscapePrintControl
              tableRef={tableRef}
              school={data.school}
              title={`LEGER NILAI ${activeSubPeriode} — ${activeClassId.toUpperCase()}`}
              subtitle={`TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester} • Wali Kelas: ${waliObj?.nama || '-'}`}
              waliName={waliObj?.nama}
              tanggal={
                activeSubPeriode === 'STS'
                  ? effectiveAcademic.tanggalRaporSTS
                  : effectiveAcademic.tanggalRaporSAS
              }
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Cari nama siswa atau NIS..."
              className="sm:w-72"
            />
            <div className="flex items-center gap-2 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-semibold text-slate-500">Urutkan:</span>
              {[
                { id: 'no', label: 'No Absen' },
                { id: 'rank', label: 'Peringkat' },
                { id: 'nama', label: 'Nama' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    sortBy === opt.id
                      ? 'bg-primary-50 text-primary-700 border border-primary-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
            <table ref={tableRef} className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 text-center">No</th>
                  <th className="py-3 px-4 min-w-[200px] sticky left-0 bg-slate-50 z-10">
                    Nama Peserta Didik
                  </th>
                  {subjects.map((s) => (
                    <th key={s.kode} className="py-3 px-2.5 text-center whitespace-nowrap">
                      {s.kode}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-center">Jumlah</th>
                  <th className="py-3 px-3 text-center">Rata-rata</th>
                  <th className="py-3 px-2.5 text-center">Pred</th>
                  <th className="py-3 px-2.5 text-center">Rank</th>
                  <th className="py-3 px-3 text-center">S / I / A</th>
                  <th className="py-3 px-4 min-w-[210px]">Catatan Wali Kelas</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status ACC</th>
                  <th data-no-print="true" className="py-3 px-3 text-center">Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rows.map((r) => {
                  const total = isSTS ? r.totalSTS : r.totalSAS;
                  const avg = isSTS ? r.avgSTS : r.avgSAS;
                  const pred = isSTS ? r.predikatSTS : r.predikatSAS;
                  const rank = isSTS ? r.rankSTS : r.rankSAS;
                  const abs = isSTS ? r.absensiSummary.triwulan1 : r.absensiSummary.triwulan2;
                  const customCatatan =
                    currentPeriodStore.catatanWalasOverride?.[r.student.id]?.[activeSubPeriode] ?? '';
                  const displayedCatatan = isSTS ? r.catatanSTS : r.catatanSAS;
                  const app = currentPeriodStore.approvals?.[`${r.student.id}__${activeSubPeriode}`] || {};
                  const waliOk = Boolean(app.wali?.approved);
                  const kepsekOk = Boolean(app.kepsek?.approved);

                  return (
                    <tr key={r.student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                        {r.student.no}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-800 sticky left-0 bg-white">
                        {r.student.nama}
                      </td>
                      {subjects.map((s) => {
                        const res = r.subjectResults[s.kode];
                        const val = isSTS ? res?.sts : res?.nilaiRaporSAS;
                        const low = val !== null && val < s.kkm;
                        return (
                          <td
                            key={s.kode}
                            className={`py-2.5 px-2.5 text-center font-semibold ${
                              low ? 'text-amber-600' : 'text-slate-700'
                            }`}
                          >
                            {formatScore(val, 1)}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                        {formatScore(total, 1)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold text-primary-700">
                        {formatScore(avg, 2)}
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <PredikatBadge huruf={pred.huruf} />
                      </td>
                      <td className="py-2.5 px-2.5 text-center">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-primary-50 text-primary-700 font-extrabold text-xs">
                          #{rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-600 whitespace-nowrap">
                        {abs.s} / {abs.i} / {abs.a}
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          disabled={readOnly}
                          value={customCatatan}
                          placeholder={displayedCatatan}
                          onChange={(e) =>
                            updateCatatanOverride(r.student.id, activeSubPeriode, e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg placeholder:text-slate-500 disabled:bg-slate-50"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-1">
                          <div className="flex items-center gap-1 text-[10px] font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                waliOk
                                  ? 'bg-pastel-sky text-cobalt-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              Wali {waliOk ? '✓' : '-'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                kepsekOk
                                  ? 'bg-pastel-mint text-primary-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              Kepsek {kepsekOk ? '✓' : '-'}
                            </span>
                          </div>
                          {!waliOk && canWaliAcc && (
                            <button
                              type="button"
                              onClick={() => approveRaporWali(r.student.id, activeSubPeriode)}
                              className="px-2 py-0.5 rounded bg-cobalt-600 text-white text-[10px] font-bold hover:bg-cobalt-700"
                            >
                              ACC Wali
                            </button>
                          )}
                          {waliOk && !kepsekOk && canKepsekAcc && (
                            <button
                              type="button"
                              onClick={() => approveRaporKepsek(r.student.id, activeSubPeriode)}
                              className="px-2 py-0.5 rounded bg-primary-600 text-white text-[10px] font-bold hover:bg-primary-700"
                            >
                              ACC Kepsek
                            </button>
                          )}
                        </div>
                      </td>
                      <td data-no-print="true" className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(r.student.id);
                            onNavigate('rapor');
                          }}
                          className="p-1.5 rounded-xl bg-primary-50 text-primary-700 hover:bg-primary-100"
                          title="Buka Rapor"
                        >
                          <FileCheck2 className="w-4 h-4" />
                        </button>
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
