import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FlaskConical,
  Download,
  Upload,
  RefreshCw,
  CheckCircle2,
  Sliders,
  ArrowLeft,
  Sparkles,
  Layers,
  AlertCircle,
  Send,
  ShieldCheck,
  LogIn,
  LogOut,
  Lock,
} from 'lucide-react';
import { useRapor } from '../context/RaporContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { SearchInput } from '../components/ui/FormControls';
import { PageTransition } from '../components/ui/PageTransition';
import { LandscapePrintControl } from '../components/rapor/LandscapePrintControl';
import {
  DEFAULT_SOAL_TYPES,
  createDefaultPointsConfig,
  calcAnabutSummary,
} from '../utils/anabutCalculations';
import {
  exportAnabutTemplateXlsx,
  importAnabutXlsx,
} from '../utils/raporTemplatesHelper';
import { formatScore, resolveEffectiveSubjectConfig } from '../utils/raporCalculations';

function buildDefaultItemsForTps(tps = []) {
  const safeTps = tps.length > 0 ? tps : [{ id: '', kode: 'TP 1.1' }];
  const items = [];
  let no = 1;
  safeTps.slice(0, 3).forEach((tp, idx) => {
    const count = idx === 0 ? 5 : idx === 1 ? 3 : 2;
    for (let k = 0; k < count; k++) {
      items.push({
        id: `soal-${no}`,
        no,
        type: 'PG',
        tpId: tp.id,
      });
      no += 1;
    }
  });
  return items;
}

export function AnabutPage({ standalone = false, onNavigate }) {
  const {
    data,
    activeUser,
    isAuthenticated,
    isAnabutLockedForActiveUser,
    loginAsUser,
    verifyTeacherPin,
    logout,
    activeClassId,
    setActiveClassId,
    currentPeriodStore,
    effectiveAcademic,
    updateAssessmentTpMapping,
    saveAnabutSession,
    syncAnabutToRapor,
    navigateRoute,
    addToast,
  } = useRapor();

  const allowedClasses = useMemo(() => {
    if (activeUser?.role === 'guru_mapel' && activeUser?.assignedClasses?.length) {
      return data.classes.filter((c) => activeUser.assignedClasses.includes(c.id));
    }
    if (activeUser?.role === 'wali_kelas' && activeUser?.classId) {
      return data.classes.filter((c) => c.id === activeUser.classId);
    }
    return data.classes;
  }, [activeUser, data.classes]);

  const [selectedClassId, setSelectedClassId] = useState(
    activeClassId || allowedClasses[0]?.id || 'Kelas 1A'
  );
  const rawSubjects = currentPeriodStore?.classConfigs?.[selectedClassId]?.subjects || [];
  const subjects = rawSubjects.map((s) => resolveEffectiveSubjectConfig(s, data.masterSubjects));

  const [selectedSubjectKode, setSelectedSubjectKode] = useState(
    activeUser?.role === 'guru_mapel' && activeUser.subjectKode
      ? activeUser.subjectKode
      : subjects[0]?.kode || 'PAI'
  );
  const [kind, setKind] = useState('UH'); // 'UH' | 'STS' | 'SAS'
  const [targetTpField, setTargetTpField] = useState('tp_sum'); // 'tp_sum' | 'tp_fmt'
  const [query, setQuery] = useState('');
  const [editingMappedTps, setEditingMappedTps] = useState(false);
  const [tpCountsDraft, setTpCountsDraft] = useState({});
  const [pendingSsoUser, setPendingSsoUser] = useState(null);
  const [ssoPin, setSsoPin] = useState('');
  const importRef = useRef(null);
  const tableRef = useRef(null);

  useEffect(() => {
    if (!allowedClasses.some((c) => c.id === selectedClassId) && allowedClasses[0]) {
      setSelectedClassId(allowedClasses[0].id);
    } else if (activeClassId && selectedClassId !== activeClassId && !standalone) {
      setSelectedClassId(activeClassId);
    }
  }, [activeClassId, standalone, allowedClasses, selectedClassId]);

  useEffect(() => {
    if (activeUser?.role === 'guru_mapel' && activeUser.subjectKode) {
      setSelectedSubjectKode(activeUser.subjectKode);
    }
  }, [activeUser?.role, activeUser?.subjectKode]);

  const subjectObj =
    subjects.find((s) => s.kode === selectedSubjectKode) || subjects[0];

  const allTps = useMemo(
    () =>
      (subjectObj?.babs || []).flatMap((b) =>
        (b.tps || []).map((t) => ({ ...t, babId: b.id, babNama: b.nama }))
      ),
    [subjectObj]
  );

  const mapKey = `${selectedClassId}__${subjectObj?.kode || ''}`;
  const raporMappedTpIds = currentPeriodStore?.assessmentTpMappings?.[mapKey]?.[kind];
  const hasRaporMapping = Array.isArray(raporMappedTpIds) && raporMappedTpIds.length > 0;

  const sessionKey = `${selectedClassId}__${subjectObj?.kode || ''}__${kind}`;
  const savedSession = currentPeriodStore?.anabut?.[sessionKey];

  const effectiveSelectedTpIds = useMemo(() => {
    if (hasRaporMapping) return raporMappedTpIds;
    if (savedSession?.selectedTpIds?.length) return savedSession.selectedTpIds;
    return allTps.slice(0, Math.min(3, allTps.length)).map((t) => t.id);
  }, [hasRaporMapping, raporMappedTpIds, savedSession?.selectedTpIds, allTps]);

  const activeTps = useMemo(() => {
    const set = new Set(effectiveSelectedTpIds);
    const list = allTps.filter((t) => set.has(t.id));
    return list.length > 0 ? list : allTps.slice(0, 1);
  }, [allTps, effectiveSelectedTpIds]);

  const locks = data.governanceLocks || {};
  const session = useMemo(() => {
    if (savedSession) {
      return {
        ...savedSession,
        pointsConfig: savedSession.pointsConfig || locks.defaultAnabutPoints || createDefaultPointsConfig(),
        scaleMin: savedSession.scaleMin ?? locks.defaultAnabutScale?.scaleMin ?? 65,
        scaleMax: savedSession.scaleMax ?? locks.defaultAnabutScale?.scaleMax ?? 100,
        useScale: savedSession.useScale ?? locks.defaultAnabutScale?.useScale ?? true,
        items: savedSession.items || buildDefaultItemsForTps(activeTps),
        responses: savedSession.responses || {},
      };
    }
    return {
      classId: selectedClassId,
      subjectKode: subjectObj?.kode || '',
      kind,
      selectedTpIds: activeTps.map((t) => t.id),
      pointsConfig: locks.defaultAnabutPoints || createDefaultPointsConfig(),
      scaleMin: locks.defaultAnabutScale?.scaleMin ?? 65,
      scaleMax: locks.defaultAnabutScale?.scaleMax ?? 100,
      useScale: locks.defaultAnabutScale?.useScale ?? true,
      items: buildDefaultItemsForTps(activeTps),
      responses: {},
    };
  }, [savedSession, selectedClassId, subjectObj?.kode, kind, activeTps, locks.defaultAnabutPoints, locks.defaultAnabutScale]);

  const classStudents = useMemo(
    () =>
      data.students
        .filter((s) => s.status !== 'nonaktif' && s.classId === selectedClassId)
        .sort((a, b) => a.no - b.no),
    [data.students, selectedClassId]
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return classStudents.filter(
      (s) => !q || s.nama.toLowerCase().includes(q) || (s.nis || '').includes(q)
    );
  }, [classStudents, query]);

  const summary = useMemo(
    () =>
      calcAnabutSummary({
        items: session.items,
        pointsConfig: session.pointsConfig,
        responses: session.responses,
        students: classStudents,
        scaleMin: session.scaleMin,
        scaleMax: session.scaleMax,
        useScale: session.useScale,
      }),
    [session, classStudents]
  );

  // SSO Gate for standalone /anabut when user is not yet signed in as Guru / Kepsek / Admin
  if (standalone && (!isAuthenticated || activeUser?.role === 'orang_tua')) {
    const teacherAccounts = data.users.filter(
      (u) => u.role === 'wali_kelas' || u.role === 'guru_mapel' || u.role === 'kepala_sekolah'
    );
    return (
      <div className="min-h-screen bg-[#F6F6F2] text-navy-800 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white border border-[#E5E8E3] rounded-2xl p-6 sm:p-8 shadow-soft space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-forest-800 text-white flex items-center justify-center shrink-0">
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-600">
                  <ShieldCheck className="w-3.5 h-3.5" /> SSO Terintegrasi E-Rapor
                </span>
                <h1 className="text-lg sm:text-xl font-extrabold text-navy-800">
                  Masuk ke Dapur Soal (`/anabut`)
                </h1>
              </div>
            </div>
            <Button size="xs" variant="outline" icon={ArrowLeft} onClick={() => navigateRoute('/')}>
              Portal Utama
            </Button>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Gunakan akun Guru / Kepala Sekolah yang sama dengan E-Rapor. Jika Anda sudah masuk di E-Rapor, halaman <code>/anabut</code> akan otomatis masuk tanpa login ulang.
          </p>

          {pendingSsoUser ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (verifyTeacherPin(pendingSsoUser, ssoPin)) {
                  loginAsUser(pendingSsoUser);
                  setPendingSsoUser(null);
                }
              }}
              className="p-4 rounded-xl bg-pastel-cream border border-[#EAE1CF] space-y-3"
            >
              <p className="text-xs font-extrabold text-navy-800">
                Verifikasi PIN untuk {pendingSsoUser.nama}
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  autoFocus
                  required
                  value={ssoPin}
                  onChange={(e) => setSsoPin(e.target.value)}
                  placeholder="Masukkan PIN akses guru..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                />
                <Button type="button" size="xs" variant="outline" onClick={() => setPendingSsoUser(null)}>
                  Ganti Akun
                </Button>
                <Button type="submit" size="xs" variant="primary" icon={LogIn}>
                  Masuk /anabut
                </Button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {teacherAccounts.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    if (data.governanceLocks?.requireLoginPin) {
                      setPendingSsoUser(u);
                      setSsoPin('');
                    } else {
                      loginAsUser(u);
                    }
                  }}
                  className="text-left p-3.5 rounded-xl border border-[#DCEADF] bg-pastel-mint hover:bg-white transition-all flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-navy-800 truncate">{u.nama}</div>
                    <div className="text-[11px] font-semibold text-primary-700 truncate">{u.jabatan}</div>
                  </div>
                  <LogIn className="w-4 h-4 text-forest-800 shrink-0" />
                </button>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#EEF0EC] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">Masuk sebagai Superadmin?</span>
            <Button size="xs" variant="soft" onClick={() => navigateRoute('/admin')}>
              Login Superadmin (/admin)
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!subjectObj) return null;

  const commitSession = (patch) => {
    saveAnabutSession(sessionKey, {
      ...session,
      classId: selectedClassId,
      subjectKode: subjectObj.kode,
      kind,
      selectedTpIds: effectiveSelectedTpIds,
      ...patch,
    });
  };

  const toggleTpSelection = (tpId) => {
    const cur = new Set(effectiveSelectedTpIds);
    if (cur.has(tpId)) {
      if (cur.size <= 1) {
        addToast('Minimal harus ada 1 TP yang dipilih untuk analisis butir soal.', 'error');
        return;
      }
      cur.delete(tpId);
    } else {
      cur.add(tpId);
    }
    const nextIds = Array.from(cur);
    updateAssessmentTpMapping(selectedClassId, subjectObj.kode, kind, nextIds);
    commitSession({ selectedTpIds: nextIds });
  };

  const handleItemCountChange = (val) => {
    const count = Math.min(50, Math.max(1, parseInt(val || '1', 10) || 1));
    const cur = [...session.items];
    if (cur.length < count) {
      for (let i = cur.length + 1; i <= count; i++) {
        cur.push({
          id: `soal-${i}`,
          no: i,
          type: 'PG',
          tpId: activeTps[0]?.id || '',
        });
      }
    } else {
      cur.length = count;
    }
    commitSession({ items: cur });
  };

  const handleGenerateByTpCounts = () => {
    const nextItems = [];
    let no = 1;
    activeTps.forEach((tp, idx) => {
      const def = idx === 0 ? 5 : idx === 1 ? 3 : 2;
      const cnt = Math.max(0, Math.min(30, parseInt(tpCountsDraft[tp.id] ?? def, 10) || 0));
      for (let k = 0; k < cnt; k++) {
        const existing = session.items[no - 1];
        nextItems.push({
          id: `soal-${no}`,
          no,
          type: existing?.type || 'PG',
          tpId: tp.id,
        });
        no += 1;
      }
    });
    if (nextItems.length === 0) {
      addToast('Total soal minimal 1.', 'error');
      return;
    }
    commitSession({ items: nextItems });
    addToast(`${nextItems.length} butir soal berhasil dipetakan otomatis ke TP.`, 'success');
  };

  const updateItemField = (itemId, field, value) => {
    commitSession({
      items: session.items.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)),
    });
  };

  const updatePoints = (typeKode, field, val) => {
    const num = val === '' ? 0 : Number(val);
    commitSession({
      pointsConfig: {
        ...session.pointsConfig,
        [typeKode]: {
          ...session.pointsConfig[typeKode],
          [field]: Number.isFinite(num) ? num : 0,
        },
      },
    });
  };

  const updateResponseCell = (studentId, itemId, val) => {
    const clean =
      typeof val === 'string'
        ? val.trim().toUpperCase()
        : val;
    const prevSt = session.responses?.[studentId] || {};
    commitSession({
      responses: {
        ...(session.responses || {}),
        [studentId]: {
          ...prevSt,
          [itemId]: clean === '' ? null : clean,
        },
      },
    });
  };

  const handleDownloadTemplate = async () => {
    await exportAnabutTemplateXlsx({
      classId: selectedClassId,
      subjectConfig: subjectObj,
      session,
      students: classStudents,
    });
    addToast(`Template Excel Anabut (${kind} ${subjectObj.kode}) dengan dropdown siap pakai diunduh.`, 'success');
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { responsesPatch, matchedCount, updatedItems } = await importAnabutXlsx(file, {
        students: classStudents,
        items: session.items,
        subjectConfig: subjectObj,
      });
      if (matchedCount === 0 && !updatedItems) {
        addToast('Tidak ada siswa yang cocok dengan template Anabut kelas ini.', 'error');
      } else {
        const merged = { ...(session.responses || {}) };
        Object.entries(responsesPatch).forEach(([sid, map]) => {
          merged[sid] = { ...(merged[sid] || {}), ...map };
        });
        commitSession({
          items: updatedItems || session.items,
          responses: merged,
        });
        addToast(
          `Berhasil mengimpor jenis soal & jawaban Anabut (${matchedCount} siswa).`,
          'success'
        );
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleFillQuickStatusForItem = (itemId, token) => {
    const nextResp = { ...(session.responses || {}) };
    classStudents.forEach((st) => {
      nextResp[st.id] = { ...(nextResp[st.id] || {}), [itemId]: token };
    });
    commitSession({ responses: nextResp });
  };

  const handleSyncToRapor = () => {
    if (!standalone) {
      setActiveClassId(selectedClassId);
    }
    syncAnabutToRapor({
      classId: selectedClassId,
      subjectKode: subjectObj.kode,
      kind,
      targetTpField,
      studentResults: summary.studentResults,
      selectedTpIds: activeTps.map((t) => t.id),
    });
  };

  return (
    <div className={standalone ? 'min-h-screen bg-[#F6F6F2] text-navy-800 p-4 sm:p-6' : ''}>
      <PageTransition className={standalone ? 'max-w-7xl mx-auto space-y-5' : 'space-y-5'}>
        {/* Top Bar for Standalone /anabut Route with Active SSO Info */}
        {standalone && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E8E3] rounded-2xl px-5 py-3.5 shadow-card">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-forest-800 text-white flex items-center justify-center">
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-navy-800">
                  Dapur Analisis Butir Soal (/anabut)
                </h1>
                <p className="text-xs text-slate-500">
                  SSO Aktif: <b className="text-forest-800">{activeUser?.nama}</b> ({activeUser?.jabatan}) • TA {effectiveAcademic.tahunAkademik} ({effectiveAcademic.semester})
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald">
                <ShieldCheck className="w-3 h-3" /> SSO Terhubung
              </Badge>
              <Button
                size="sm"
                variant="outline"
                icon={ArrowLeft}
                onClick={() => navigateRoute('/')}
              >
                Dashboard E-Rapor
              </Button>
              <Button
                size="sm"
                variant="danger"
                icon={LogOut}
                onClick={() => {
                  logout();
                  navigateRoute('/');
                }}
              >
                Keluar
              </Button>
            </div>
          </div>
        )}

        {/* Selector Header: Kelas, Mapel, Jenis Asesmen */}
        <Card className="bg-forest-800 text-white border border-forest-800">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-primary-500 text-white flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-pastel-mint">
                    Analisis Butir Soal (PAP & Indeks Kesukaran)
                  </span>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white">
                    {kind === 'UH'
                      ? 'UH / Sumatif Lingkup Materi'
                      : kind === 'STS'
                        ? 'Sumatif Tengah Semester (UTS/STS)'
                        : 'Sumatif Akhir Semester (UAS/SAS)'}{' '}
                    — {subjectObj.nama} ({selectedClassId})
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-2 text-xs font-bold bg-white text-navy-800 rounded-xl"
                >
                  {allowedClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </select>
                <select
                  value={subjectObj.kode}
                  disabled={activeUser?.role === 'guru_mapel'}
                  onChange={(e) => setSelectedSubjectKode(e.target.value)}
                  className="px-3 py-2 text-xs font-bold bg-white text-navy-800 rounded-xl disabled:opacity-90"
                >
                  {subjects.map((s) => (
                    <option key={s.kode} value={s.kode}>
                      {s.kode} — {s.nama}
                    </option>
                  ))}
                </select>
                <div className="inline-flex bg-forest-900 p-1 rounded-xl border border-forest-700">
                  {['UH', 'STS', 'SAS'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        kind === k
                          ? 'bg-white text-forest-800 shadow-sm'
                          : 'text-[#DCEADF] hover:text-white'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 1. Sinkronisasi TP dengan Rapor */}
        <Card>
          <CardHeader className="flex-col sm:flex-row sm:items-center">
            <CardTitle
              icon={Layers}
              subtitle={
                hasRaporMapping
                  ? `TP untuk ${kind} sudah ditentukan dari Rapor (otomatis terhubung tanpa perlu memilih ulang)`
                  : `TP untuk ${kind} belum ditetapkan di Rapor — pilih di sini agar otomatis tersinkron ke Rapor`
              }
            >
              1. Cakupan TP yang Diujikan ({kind})
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant={hasRaporMapping ? 'emerald' : 'amber'}>
                {hasRaporMapping ? 'Tersinkron dari Rapor' : 'Pilih & Sinkronkan ke Rapor'}
              </Badge>
              {hasRaporMapping && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setEditingMappedTps((v) => !v)}
                >
                  {editingMappedTps ? 'Tutup Edit TP' : 'Sesuaikan TP'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {(!hasRaporMapping || editingMappedTps) && (
              <div className="flex flex-wrap gap-2">
                {allTps.map((tp) => {
                  const checked = activeTps.some((a) => a.id === tp.id);
                  return (
                    <label
                      key={tp.id}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        checked
                          ? 'bg-pastel-mint border-primary-400 text-forest-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTpSelection(tp.id)}
                        className="rounded text-primary-600"
                      />
                      <span>
                        <b>{tp.kode}</b> ({tp.babNama})
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Breakdown jumlah soal per TP (generator cepat: misal TP 1 = 5 soal, TP 2 = 3 soal, TP 3 = 2 soal) */}
            <div className="p-3.5 rounded-2xl bg-pastel-sky border border-[#D9E8F0] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-navy-800">
                  Pemetaan Jumlah Soal per TP (PAP):
                </span>
                <Button size="xs" variant="primary" icon={Sparkles} onClick={handleGenerateByTpCounts}>
                  Susun Nomor Soal Otomatis
                </Button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {activeTps.map((tp, idx) => {
                  const meta = summary.tpMeta.find((m) => m.tpId === tp.id);
                  const curCount = meta?.itemCount ?? (idx === 0 ? 5 : idx === 1 ? 3 : 2);
                  return (
                    <div
                      key={tp.id}
                      className="px-3 py-2 rounded-xl bg-white border border-[#D7E4F0] flex items-center gap-2 text-xs"
                    >
                      <span className="font-extrabold text-primary-700">{tp.kode}:</span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={tpCountsDraft[tp.id] ?? curCount}
                        onChange={(e) =>
                          setTpCountsDraft((prev) => ({ ...prev, [tp.id]: e.target.value }))
                        }
                        className="w-12 px-1.5 py-0.5 text-center font-bold border border-slate-200 rounded-lg"
                      />
                      <span className="text-[11px] text-slate-500">
                        soal ({meta?.pointsPerItem || 0} poin PAP/soal)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Jenis Soal Baku, Bobot Poin & Skala Min 65 - Max 100 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <Card className="xl:col-span-7">
            <CardHeader>
              <CardTitle
                icon={Sliders}
                subtitle="Kategori soal baku dengan poin bawaan yang dapat disesuaikan guru"
              >
                2. Jenis Soal & Bobot Poin (Benar / Hampir Benar / Salah)
              </CardTitle>
              {isAnabutLockedForActiveUser ? (
                <Badge variant="rose">
                  <Lock className="w-3 h-3" /> Dikunci Superadmin
                </Badge>
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  icon={RefreshCw}
                  onClick={() => commitSession({ pointsConfig: createDefaultPointsConfig() })}
                >
                  Reset Poin Bawaan
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.values(DEFAULT_SOAL_TYPES).map((t) => {
                const cfg = session.pointsConfig[t.kode] || t;
                return (
                  <div
                    key={t.kode}
                    className="p-3.5 rounded-2xl border border-[#E2ECF5] bg-[#F8FBFE] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-navy-800">{t.label}</span>
                      <Badge variant="sky">{t.kode}</Badge>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">Benar (B)</span>
                        <input
                          type="number"
                          step="0.5"
                          disabled={isAnabutLockedForActiveUser}
                          value={cfg.benar}
                          onChange={(e) => updatePoints(t.kode, 'benar', e.target.value)}
                          className="w-16 px-2 py-1 text-center font-bold bg-white border border-slate-200 rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                      {t.hasHampir && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-600">Hampir (HB)</span>
                          <input
                            type="number"
                            step="0.5"
                            disabled={isAnabutLockedForActiveUser}
                            value={cfg.hampirBenar ?? 2.5}
                            onChange={(e) => updatePoints(t.kode, 'hampirBenar', e.target.value)}
                            className="w-16 px-2 py-1 text-center font-bold bg-white border border-slate-200 rounded-lg disabled:bg-slate-100"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">Salah (S)</span>
                        <input
                          type="number"
                          step="0.5"
                          disabled={isAnabutLockedForActiveUser}
                          value={cfg.salah}
                          onChange={(e) => updatePoints(t.kode, 'salah', e.target.value)}
                          className="w-16 px-2 py-1 text-center font-bold bg-white border border-slate-200 rounded-lg disabled:bg-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader>
              <CardTitle
                icon={CheckCircle2}
                subtitle="Atur batas nilai minimal & maksimal PAP hasil akhir"
              >
                3. Skala Nilai PAP (Min 65 – Max 100)
              </CardTitle>
              {isAnabutLockedForActiveUser && (
                <Badge variant="rose">
                  <Lock className="w-3 h-3" /> Dikunci Superadmin
                </Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-navy-800">
                <input
                  type="checkbox"
                  disabled={isAnabutLockedForActiveUser}
                  checked={session.useScale}
                  onChange={(e) => commitSession({ useScale: e.target.checked })}
                  className="w-4 h-4 rounded text-primary-600"
                />
                <span>Aktifkan Rentang Nilai Minimal & Maksimal (Default 65 – 100)</span>
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Jumlah Soal
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={session.items.length}
                    onChange={(e) => handleItemCountChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl text-center"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nilai Min
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    disabled={isAnabutLockedForActiveUser || !session.useScale}
                    value={session.scaleMin}
                    onChange={(e) =>
                      commitSession({ scaleMin: Math.min(99, Math.max(0, Number(e.target.value) || 0)) })
                    }
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl text-center disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nilai Max
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    disabled={isAnabutLockedForActiveUser || !session.useScale}
                    value={session.scaleMax}
                    onChange={(e) =>
                      commitSession({ scaleMax: Math.min(100, Math.max(1, Number(e.target.value) || 100)) })
                    }
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-200 rounded-xl text-center disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-pastel-mint border border-[#DCEADF] text-[11px] text-slate-700 leading-relaxed">
                {kind === 'UH' ? (
                  <>
                    <b>Aturan UH:</b> Nilai total Lingkup Materi tetap tampil untuk rekap guru, namun yang dikirim ke Rapor adalah <b>Nilai Akhir per TP</b>.
                  </>
                ) : (
                  <>
                    <b>Aturan {kind}:</b> Nilai akhir keseluruhan <b>{kind}</b> dikirim ke kolom {kind} di Rapor, sambil tetap melihat pencapaian per TP.
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 4. Pemetaan Soal & Matriks Analisis Butir Soal */}
        <Card>
          <CardHeader className="flex-col !items-stretch gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <CardTitle
                icon={FlaskConical}
                subtitle={`Isi kode B (Benar), HB (Hampir Benar), S (Salah) atau angka poin langsung • Import template siap pakai`}
              >
                4. Matriks Analisis Butir Soal & Sinkron Rapor
              </CardTitle>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="xs" variant="outline" icon={Download} onClick={handleDownloadTemplate}>
                  Template Anabut (.xlsx)
                </Button>
                <Button size="xs" variant="soft" icon={Upload} onClick={() => importRef.current?.click()}>
                  Import Anabut
                </Button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportExcel}
                  className="hidden"
                />
                {kind === 'UH' && (
                  <select
                    value={targetTpField}
                    onChange={(e) => setTargetTpField(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="tp_sum">Masuk ke: Sumatif TP</option>
                    <option value="tp_fmt">Masuk ke: Formatif TP</option>
                  </select>
                )}
                <Button size="xs" variant="primary" icon={Send} onClick={handleSyncToRapor}>
                  {kind === 'UH' ? 'Sinkronkan Nilai per TP ke Rapor' : `Sinkronkan Nilai ${kind} ke Rapor`}
                </Button>
                <LandscapePrintControl
                  tableRef={tableRef}
                  school={data.school}
                  title={`REKAP ANALISIS BUTIR SOAL (${kind}) — ${subjectObj.nama.toUpperCase()} (${selectedClassId})`}
                  subtitle={`TA ${effectiveAcademic.tahunAkademik} • Semester ${effectiveAcademic.semester} • ${session.items.length} Butir Soal`}
                  waliName={activeUser?.nama}
                  tanggal={effectiveAcademic.tanggalRaporSAS}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Cari siswa..."
                className="sm:w-64"
              />
              <span className="text-[11px] text-slate-500">
                Ketik <b>B</b> (Benar), <b>HB</b> (Hampir Benar), <b>S</b> (Salah), atau skor poin per butir.
              </span>
            </div>
          </CardHeader>

          <CardContent>
            <div className="overflow-x-auto rounded-2xl border border-[#E2ECF5]">
              <table ref={tableRef} className="w-full text-left border-collapse text-xs">
                <thead>
                  {/* Row 1: Item No */}
                  <tr className="bg-[#EFF5FB] border-b border-[#D7E4F0] font-extrabold text-navy-800">
                    <th rowSpan={3} className="py-2 px-3 text-center w-10">
                      No
                    </th>
                    <th
                      rowSpan={3}
                      className="py-2 px-3 min-w-[180px] sticky left-0 bg-[#EFF5FB] z-10 border-r border-[#D7E4F0]"
                    >
                      Nama Peserta Didik
                    </th>
                    {session.items.map((it) => (
                      <th
                        key={it.id}
                        className="py-1.5 px-1.5 text-center border-r border-[#D7E4F0] min-w-[78px]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span>#{it.no}</span>
                          <button
                            type="button"
                            title="Isi semua B (Benar) pada nomor ini"
                            onClick={() => handleFillQuickStatusForItem(it.id, 'B')}
                            className="px-1 rounded bg-pastel-mint text-primary-700 text-[9px] hover:bg-primary-100"
                          >
                            All B
                          </button>
                        </div>
                      </th>
                    ))}
                    <th rowSpan={3} className="py-2 px-3 text-center bg-pastel-sky text-cobalt-800 whitespace-nowrap">
                      {kind === 'UH' ? 'Nilai Lingkup Materi' : `Nilai Akhir ${kind}`}
                      <div className="text-[9px] font-normal">(PAP &amp; Skala)</div>
                    </th>
                    {activeTps.map((tp) => (
                      <th
                        key={tp.id}
                        rowSpan={3}
                        className="py-2 px-2.5 text-center bg-pastel-mint text-forest-800 whitespace-nowrap border-l border-[#DCEADF]"
                      >
                        {tp.kode}
                        <div className="text-[9px] font-normal">(Masuk Rapor)</div>
                      </th>
                    ))}
                  </tr>

                  {/* Row 2: Jenis Soal selector */}
                  <tr className="bg-white border-b border-[#E2ECF5]">
                    {session.items.map((it) => (
                      <th key={`${it.id}-type`} className="py-1 px-1 border-r border-[#EDF3F9]">
                        <select
                          value={it.type}
                          onChange={(e) => updateItemField(it.id, 'type', e.target.value)}
                          className="w-full px-1 py-0.5 text-[10px] font-bold bg-[#F8FBFE] border border-slate-200 rounded"
                        >
                          <option value="PG">PG</option>
                          <option value="ISIAN">ISIAN</option>
                          <option value="URAIAN">URAIAN</option>
                        </select>
                      </th>
                    ))}
                  </tr>

                  {/* Row 3: TP assignment selector */}
                  <tr className="bg-[#F8FBFE] border-b border-[#D7E4F0]">
                    {session.items.map((it) => (
                      <th key={`${it.id}-tp`} className="py-1 px-1 border-r border-[#EDF3F9]">
                        <select
                          value={it.tpId}
                          onChange={(e) => updateItemField(it.id, 'tpId', e.target.value)}
                          className="w-full px-1 py-0.5 text-[10px] font-bold bg-white border border-slate-200 rounded text-primary-700"
                        >
                          {activeTps.map((tp) => (
                            <option key={tp.id} value={tp.id}>
                              {tp.kode}
                            </option>
                          ))}
                        </select>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#EDF3F9]">
                  {filteredStudents.map((st) => {
                    const stResp = session.responses?.[st.id] || {};
                    const stRes = summary.studentResults[st.id] || {};

                    return (
                      <tr key={st.id} className="hover:bg-[#F8FBFE]">
                        <td className="py-2 px-3 text-center font-semibold text-slate-500">
                          {st.no}
                        </td>
                        <td className="py-2 px-3 font-bold text-navy-800 sticky left-0 bg-white border-r border-[#EDF3F9]">
                          {st.nama}
                        </td>
                        {session.items.map((it) => (
                          <td key={`${st.id}-${it.id}`} className="py-1.5 px-1 text-center border-r border-[#EDF3F9]">
                            <input
                              type="text"
                              value={stResp[it.id] ?? ''}
                              onChange={(e) => updateResponseCell(st.id, it.id, e.target.value)}
                              placeholder={it.type === 'URAIAN' ? 'B/HB/S' : 'B/S'}
                              className="w-16 px-1.5 py-1 text-center text-xs font-bold border border-slate-200 rounded-lg bg-white uppercase focus:outline-none focus:border-primary-500"
                            />
                          </td>
                        ))}
                        <td className="py-2 px-3 text-center bg-[#F4F9FC] font-extrabold text-cobalt-800">
                          <div>{formatScore(stRes.finalTotalScore, 1)}</div>
                          {stRes.papTotalPct !== null && (
                            <div className="text-[10px] font-semibold text-slate-500">
                              PAP: {formatScore(stRes.papTotalPct, 1)}%
                            </div>
                          )}
                        </td>
                        {activeTps.map((tp) => {
                          const tpVal = stRes.perTp?.[tp.id];
                          return (
                            <td
                              key={`${st.id}-${tp.id}`}
                              className="py-2 px-2.5 text-center bg-[#F5FAF6] font-extrabold text-forest-800 border-l border-[#DCEADF]"
                            >
                              <div>{formatScore(tpVal?.finalScore, 1)}</div>
                              {tpVal?.papPct !== null && tpVal?.papPct !== undefined && (
                                <div className="text-[10px] font-semibold text-slate-500">
                                  PAP: {formatScore(tpVal.papPct, 0)}%
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>

                {/* Footer Row: Rumus Indeks Kesukaran per Butir Soal */}
                <tfoot>
                  <tr className="bg-pastel-sand border-t-2 border-[#D7E4F0] text-[11px] font-bold">
                    <td colSpan={2} className="py-2.5 px-3 sticky left-0 bg-pastel-sand z-10 border-r border-[#D7E4F0] text-navy-800">
                      Indeks Kesukaran (P) &amp; Kategori Soal
                    </td>
                    {summary.itemStats.map((stat) => (
                      <td
                        key={`${stat.itemId}-foot`}
                        className="py-2 px-1.5 text-center border-r border-[#EAE1CF]"
                      >
                        <div className="font-extrabold text-navy-800">
                          P: {stat.pIndex !== null ? stat.pIndex.toFixed(2) : '-'}
                        </div>
                        <Badge variant={stat.difficultyVariant}>{stat.difficultyLabel}</Badge>
                        {stat.filledCount > 0 && (
                          <div className="text-[9px] text-slate-500 mt-0.5">
                            B: {stat.fullCorrectCount}/{stat.filledCount}
                          </div>
                        )}
                      </td>
                    ))}
                    <td colSpan={1 + activeTps.length} className="py-2 px-3 text-[11px] text-slate-600 font-medium">
                      P &gt; 0.70 = Mudah • 0.30–0.70 = Sedang • P &lt; 0.30 = Sukar
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
              <AlertCircle className="w-4 h-4 text-cobalt-600 shrink-0" />
              <span>
                Rumus Indeks Kesukaran: <code>P = (Rata-rata Skor Butir − Skor Min) / (Skor Maks − Skor Min)</code>. Untuk PG (1/0), sama dengan <code>Jumlah Benar / Jumlah Siswa</code>.
              </span>
            </div>
          </CardContent>
        </Card>
      </PageTransition>
    </div>
  );
}
