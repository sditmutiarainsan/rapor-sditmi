import React, { useState, useEffect, useRef } from 'react';
import {
  Briefcase,
  Sliders,
  Layers,
  Copy,
  BookOpenCheck,
  Calculator,
  ClipboardCheck,
  Lock,
  FlaskConical,
  Download,
  Upload,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { SearchInput } from '../components/ui/FormControls';
import { PageTransition } from '../components/ui/PageTransition';
import { MapelRekapPanel } from '../components/rapor/MapelRekapPanel';
import { MapelUjianPanel } from '../components/rapor/MapelUjianPanel';
import { AssessmentTpSyncCard } from '../components/rapor/AssessmentTpSyncCard';
import { DownloadAllAssessmentsCard } from '../components/rapor/DownloadAllAssessmentsCard';
import { RoleWorkflowStepper } from '../components/rapor/RoleWorkflowStepper';
import { exportMapelTemplateXlsx, importMapelGradesXlsx } from '../utils/mapelExcelHelper';
import { formatScore } from '../utils/raporCalculations';

function ScoreInput({ value, onChange }) {
  return (
    <input
      type="number"
      min={0}
      max={100}
      step="any"
      value={value === null || value === undefined ? '' : value}
      placeholder="-"
      onChange={(e) => onChange(e.target.value)}
      className="w-14 sm:w-16 px-1.5 py-1.5 text-center text-xs font-bold rounded-lg border bg-white border-slate-200 text-navy-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
    />
  );
}

export function GuruMapelPage() {
  const {
    data,
    activeUser,
    activeClassId,
    setActiveClassId,
    leger,
    currentPeriodStore,
    updateMasterSubjectGlobalBobot,
    setBabCount,
    setTpCountInBab,
    updateBabName,
    updateBabCapaian,
    updateTpDeskripsi,
    copySubjectStructureToClasses,
    updateGradeValue,
    bulkImportMapelGrades,
    isBobotLockedForActiveUser,
    navigateRoute,
    addToast,
  } = useRapor();

  const subjectKode = activeUser?.subjectKode || 'PAI';
  const masterSubj = data.masterSubjects.find((m) => m.kode === subjectKode) || data.masterSubjects[0];
  const allowedClasses = activeUser?.assignedClasses || data.classes.map((c) => c.id);

  const [stepTab, setStepTab] = useState('nilai'); // 'bab_tp' | 'nilai' | 'ujian' | 'rekap'
  const [selectedBabId, setSelectedBabId] = useState('bab1');
  const [query, setQuery] = useState('');
  const importExcelRef = useRef(null);

  const classSubj =
    leger.subjects.find((s) => s.kode === subjectKode) || leger.subjects[0];

  useEffect(() => {
    if (classSubj?.babs?.length && !classSubj.babs.some((b) => b.id === selectedBabId)) {
      setSelectedBabId(classSubj.babs[0].id);
    }
  }, [classSubj, selectedBabId]);

  if (!masterSubj || !classSubj) return null;

  const globalBobot = masterSubj.globalBobot || { formatif: 60, sts: 20, sas: 20 };
  const includeFormatif = masterSubj.includeFormatif !== false;
  const globalBobotTp = masterSubj.globalBobotTp || { formatif: 50, sumatif: 50 };
  const deskripsiMode = data.school?.deskripsiMode || 'tp';
  const activeBab = classSubj.babs?.find((b) => b.id === selectedBabId) || classSubj.babs?.[0];

  const filteredRows = leger.rows.filter(({ student }) => {
    const q = query.trim().toLowerCase();
    return !q || student.nama.toLowerCase().includes(q) || (student.nis || '').includes(q);
  });

  const handleCopyAllClasses = () => {
    const targets = allowedClasses.filter((c) => c !== activeClassId);
    if (targets.length === 0) return;
    copySubjectStructureToClasses(activeClassId, targets, subjectKode);
  };

  const handleDownloadTemplate = () => {
    exportMapelTemplateXlsx({
      classId: activeClassId,
      subjectConfig: classSubj,
      students: leger.rows.map((r) => r.student),
      gradesMap: currentPeriodStore.grades,
    });
    addToast(`Template Excel ${subjectKode} (${activeClassId}) berhasil diunduh.`, 'success');
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { updates, matchedCount } = await importMapelGradesXlsx(file, {
        students: leger.rows.map((r) => r.student),
        subjectConfig: classSubj,
      });
      if (matchedCount === 0) {
        addToast('Tidak ada siswa yang cocok dengan template kelas ini.', 'error');
      } else {
        bulkImportMapelGrades(subjectKode, updates);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleGlobalTpBobotChange = (field, rawVal) => {
    const clamped = Math.min(100, Math.max(0, Number(rawVal) || 0));
    const other = 100 - clamped;
    updateMasterSubjectGlobalBobot(subjectKode, {
      globalBobotTp:
        field === 'formatif'
          ? { formatif: clamped, sumatif: other }
          : { formatif: other, sumatif: clamped },
    });
  };

  const totalRaporWeight = (globalBobot.formatif || 0) + (globalBobot.sts || 0) + (globalBobot.sas || 0);
  const canEditGlobalBobot = !isBobotLockedForActiveUser;

  return (
    <PageTransition className="space-y-5">
      <RoleWorkflowStepper onGuruMapelStep={setStepTab} />

      {/* Global Bobot Card (Solid Pastel Mint) */}
      <Card className="border border-[#DCEADF] bg-pastel-mint">
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <CardTitle
            icon={Sliders}
            subtitle={`1 pengaturan bobot global untuk mapel ${masterSubj.nama} di seluruh kelas ajar`}
          >
            Bobot Penilaian Global — {masterSubj.nama} ({masterSubj.kode})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {isBobotLockedForActiveUser && (
              <Badge variant="rose">
                <Lock className="w-3 h-3" /> Dikunci Superadmin
              </Badge>
            )}
            <Badge variant={totalRaporWeight === 100 ? 'emerald' : 'amber'}>
              Total Rapor: {totalRaporWeight}%
            </Badge>
            <Badge variant="violet">Berlaku Semua Kelas ({allowedClasses.length} Rombel)</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">KKM</label>
              <input
                type="number"
                disabled={!canEditGlobalBobot}
                value={masterSubj.kkm ?? 65}
                onChange={(e) =>
                  updateMasterSubjectGlobalBobot(subjectKode, { kkm: Number(e.target.value) || 65 })
                }
                className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Rata-Rata TP %</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditGlobalBobot}
                value={globalBobot.formatif}
                onChange={(e) =>
                  updateMasterSubjectGlobalBobot(subjectKode, {
                    globalBobot: {
                      ...globalBobot,
                      formatif: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">STS %</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditGlobalBobot}
                value={globalBobot.sts}
                onChange={(e) =>
                  updateMasterSubjectGlobalBobot(subjectKode, {
                    globalBobot: {
                      ...globalBobot,
                      sts: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">SAS %</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEditGlobalBobot}
                value={globalBobot.sas}
                onChange={(e) =>
                  updateMasterSubjectGlobalBobot(subjectKode, {
                    globalBobot: {
                      ...globalBobot,
                      sas: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    },
                  })
                }
                className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#DCEADF] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditGlobalBobot}
                checked={includeFormatif}
                onChange={(e) =>
                  updateMasterSubjectGlobalBobot(subjectKode, { includeFormatif: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary-600"
              />
              <span className="text-xs font-extrabold text-navy-800">
                Libatkan Nilai Formatif dalam setiap TP
              </span>
            </label>

            {includeFormatif ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600">Formatif TP %:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={!canEditGlobalBobot}
                    value={globalBobotTp.formatif}
                    onChange={(e) => handleGlobalTpBobotChange('formatif', e.target.value)}
                    className="w-20 px-2.5 py-1 text-xs font-bold bg-[#F8FBFE] border border-slate-200 rounded-lg text-center disabled:bg-slate-100"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600">Sumatif TP %:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={!canEditGlobalBobot}
                    value={globalBobotTp.sumatif}
                    onChange={(e) => handleGlobalTpBobotChange('sumatif', e.target.value)}
                    className="w-20 px-2.5 py-1 text-xs font-bold bg-[#F8FBFE] border border-slate-200 rounded-lg text-center disabled:bg-slate-100"
                  />
                </div>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#8C6A2E]">
                Nilai TP dihitung 100% dari Sumatif TP (Formatif tidak dilibatkan).
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Class Selector Tabs (Per Kelas View) */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {allowedClasses.map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => setActiveClassId(cid)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  activeClassId === cid
                    ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cid}
              </button>
            ))}
          </div>

          {allowedClasses.length > 1 && (
            <Button size="xs" variant="soft" icon={Copy} onClick={handleCopyAllClasses}>
              Salin BAB, Capaian & TP ke Kelas Lain
            </Button>
          )}
        </div>
      </Card>

      {/* Step Tabs inside Selected Class */}
      <Card>
        <CardHeader className="flex-col !items-stretch gap-3.5">
          <CardTitle
            icon={Briefcase}
            subtitle={`Kelola BAB, Capaian BAB, TP (Formatif/Sumatif), UTS/STS & UAS/SAS untuk ${activeClassId}`}
          >
            {activeClassId} — {masterSubj.nama}
          </CardTitle>

          <div className="inline-flex flex-wrap bg-[#EFF5FB] p-1 rounded-xl border border-[#D7E4F0] gap-1 w-fit">
            {[
              { id: 'bab_tp', label: '1. BAB & TP', icon: Layers },
              { id: 'nilai', label: '2. Nilai TP (Fmt & Sum)', icon: BookOpenCheck },
              { id: 'ujian', label: '3. UTS/STS & UAS/SAS', icon: ClipboardCheck },
              { id: 'rekap', label: '4. Rekap & Pengalian', icon: Calculator },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStepTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    stepTab === tab.id
                      ? 'bg-forest-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {stepTab === 'bab_tp' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <label className="text-xs font-bold text-slate-700">Jumlah BAB di {activeClassId}:</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={(classSubj.babs || []).length}
                  onChange={(e) => setBabCount(activeClassId, subjectKode, e.target.value)}
                  className="w-20 px-3 py-1.5 text-sm font-bold bg-white border border-slate-200 rounded-xl text-center"
                />
              </div>

              <AssessmentTpSyncCard classId={activeClassId} subjectObj={classSubj} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(classSubj.babs || []).map((bab) => (
                  <div key={bab.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={bab.nama}
                        onChange={(e) => updateBabName(activeClassId, subjectKode, bab.id, e.target.value)}
                        className="font-extrabold text-sm text-navy-800 border-b border-transparent focus:border-primary-500 focus:outline-none bg-transparent"
                      />
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-500">Jml TP:</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={(bab.tps || []).length}
                          onChange={(e) =>
                            setTpCountInBab(activeClassId, subjectKode, bab.id, e.target.value)
                          }
                          className="w-14 px-2 py-1 text-center font-bold border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Capaian BAB {deskripsiMode === 'bab' && <span className="text-primary-600">(Aktif di Rapor)</span>}
                      </label>
                      <textarea
                        rows={2}
                        value={bab.capaianBab || ''}
                        onChange={(e) =>
                          updateBabCapaian(activeClassId, subjectKode, bab.id, e.target.value)
                        }
                        placeholder={`Tulis deskripsi capaian keseluruhan untuk ${bab.nama}...`}
                        className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-[#F8FBFE]"
                      />
                    </div>

                    <div className="space-y-2">
                      {(bab.tps || []).map((tp) => (
                        <div key={tp.id} className="flex items-start gap-2">
                          <span className="px-2 py-1.5 rounded-lg bg-pastel-mint text-primary-700 text-[11px] font-bold shrink-0">
                            {tp.kode}
                          </span>
                          <input
                            type="text"
                            value={tp.deskripsi}
                            onChange={(e) =>
                              updateTpDeskripsi(
                                activeClassId,
                                subjectKode,
                                bab.id,
                                tp.id,
                                e.target.value
                              )
                            }
                            placeholder={`Deskripsi ${tp.kode}...`}
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stepTab === 'nilai' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <SearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Cari nama siswa..."
                  className="sm:w-64"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadTemplate}>
                    Template Excel
                  </Button>
                  <Button size="xs" variant="soft" icon={Upload} onClick={() => importExcelRef.current?.click()}>
                    Import Nilai
                  </Button>
                  <input
                    ref={importExcelRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleImportExcel}
                    className="hidden"
                  />
                  <Button size="xs" variant="primary" onClick={() => setStepTab('ujian')}>
                    Input UTS/STS & UAS/SAS →
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(classSubj.babs || []).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBabId(b.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        activeBab?.id === b.id
                          ? 'bg-pastel-mint text-forest-800 border-primary-400'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {b.nama}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  Bobot TP:{' '}
                  <b className="text-primary-700">
                    {includeFormatif
                      ? `Formatif ${globalBobotTp.formatif}% + Sumatif ${globalBobotTp.sumatif}%`
                      : 'Sumatif TP 100%'}
                  </b>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-pastel-sky border border-[#D9E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-cobalt-800 font-semibold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Kolom <b>Sumatif TP</b> terkunci di tampilan Rapor — pengisiannya dilakukan melalui Dapur Soal (<code>/anabut</code>).
                </span>
                <Button size="xs" variant="outline" icon={FlaskConical} onClick={() => navigateRoute('/anabut')}>
                  Isi Sumatif TP di /anabut
                </Button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] text-[10px] font-extrabold uppercase tracking-wider text-navy-800">
                      <th rowSpan={2} className="py-2.5 px-3 text-center">No</th>
                      <th rowSpan={2} className="py-2.5 px-4 min-w-[180px] sticky left-0 bg-[#EFF5FB] z-10 border-r border-[#D7E4F0]">
                        Nama Siswa
                      </th>
                      {(activeBab?.tps || []).map((tp) => (
                        <th
                          key={tp.id}
                          colSpan={includeFormatif ? 3 : 1}
                          title={tp.deskripsi}
                          className="py-2 px-2 text-center border-r border-[#D7E4F0] bg-white"
                        >
                          {tp.kode}
                        </th>
                      ))}
                      <th rowSpan={2} className="py-2.5 px-3 text-center bg-pastel-mint text-forest-800">
                        NA {activeBab?.nama}
                      </th>
                      <th rowSpan={2} className="py-2.5 px-3 text-center bg-pastel-sky text-cobalt-800">
                        Rata-Rata TP
                      </th>
                    </tr>
                    <tr className="bg-[#F8FBFE] border-b border-[#E2ECF5] text-[10px] font-bold text-slate-600">
                      {(activeBab?.tps || []).map((tp) => (
                        <React.Fragment key={`${tp.id}-sub`}>
                          {includeFormatif && (
                            <th className="py-1.5 px-1.5 text-center bg-[#F4F9FC] text-cobalt-700">
                              Fmt ({globalBobotTp.formatif}%)
                            </th>
                          )}
                          <th className="py-1.5 px-1.5 text-center bg-[#F5FAF6] text-primary-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5 text-slate-400" />
                              Sum ({includeFormatif ? `${globalBobotTp.sumatif}%` : '100%'})
                            </span>
                          </th>
                          {includeFormatif && (
                            <th className="py-1.5 px-1.5 text-center border-r border-[#D7E4F0] text-navy-800">
                              Nilai TP
                            </th>
                          )}
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF3F9] text-xs">
                    {filteredRows.map(({ student, subjectResults }) => {
                      const raw =
                        currentPeriodStore.grades?.[student.id]?.[subjectKode] || {};
                      const res = subjectResults[subjectKode] || {};
                      const babRes = res.babResults?.[activeBab?.id] || {};
                      return (
                        <tr key={student.id} className="hover:bg-[#F8FBFE]">
                          <td className="py-2 px-3 text-center font-semibold text-slate-500">
                            {student.no}
                          </td>
                          <td className="py-2 px-4 font-bold text-navy-800 sticky left-0 bg-white border-r border-[#EDF3F9]">
                            {student.nama}
                          </td>
                          {(activeBab?.tps || []).map((tp) => {
                            const tpRes = res.tpResults?.[tp.id] || {};
                            const fmtVal =
                              raw.tpFormatifScores?.[tp.id] ??
                              (raw.tpSumatifScores?.[tp.id] === undefined ? raw.tpScores?.[tp.id] : undefined);
                            const sumVal =
                              raw.tpSumatifScores?.[tp.id] ??
                              (!includeFormatif ? raw.tpScores?.[tp.id] : undefined);
                            return (
                              <React.Fragment key={`${student.id}-${tp.id}`}>
                                {includeFormatif && (
                                  <td className="py-2 px-1.5 text-center bg-[#F4F9FC]">
                                    <ScoreInput
                                      value={fmtVal}
                                      onChange={(val) =>
                                        updateGradeValue(student.id, subjectKode, 'tp_fmt', tp.id, val)
                                      }
                                    />
                                  </td>
                                )}
                                <td
                                  className="py-2 px-1.5 text-center bg-[#F5FAF6]"
                                  title="Sumatif TP terkunci di Rapor; diisi otomatis dari sinkronisasi /anabut"
                                >
                                  <span className="inline-flex items-center justify-center gap-1 w-14 sm:w-16 px-1.5 py-1.5 text-xs font-bold rounded-lg bg-[#EDF2F7] border border-[#D7E4F0] text-slate-600 cursor-not-allowed select-none">
                                    <Lock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                    {sumVal !== null && sumVal !== undefined ? formatScore(sumVal, 1) : '-'}
                                  </span>
                                </td>
                                {includeFormatif && (
                                  <td className="py-2 px-2 text-center font-extrabold text-navy-800 border-r border-[#EDF3F9]">
                                    {formatScore(tpRes.nilai, 1)}
                                  </td>
                                )}
                              </React.Fragment>
                            );
                          })}
                          <td className="py-2 px-3 text-center font-extrabold text-primary-700 bg-pastel-mint">
                            {formatScore(babRes.na, 2)}
                          </td>
                          <td className="py-2 px-3 text-center font-extrabold text-cobalt-700 bg-pastel-sky">
                            {formatScore(res.rataRataTP, 2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {stepTab === 'ujian' && (
            <MapelUjianPanel
              classId={activeClassId}
              subjectObj={classSubj}
              legerRows={filteredRows}
              onDownloadTemplate={handleDownloadTemplate}
              onImportUpdates={handleImportExcel}
              onGoRekap={() => setStepTab('rekap')}
            />
          )}

          {stepTab === 'rekap' && (
            <MapelRekapPanel
              classId={activeClassId}
              subjectObj={classSubj}
              legerRows={filteredRows}
            />
          )}
        </CardContent>
      </Card>

      <DownloadAllAssessmentsCard classId={activeClassId} />
    </PageTransition>
  );
}
