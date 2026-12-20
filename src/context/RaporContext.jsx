import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import seedData from '../data/seedData.json';
import {
  ALL_MONTHS,
  calcClassLeger,
  calcSchoolMonitoring,
  getPeriodKey,
} from '../utils/raporCalculations';
import {
  pullDataFromSheets,
  pushDataToSheets,
  archiveRaporPdfToDrive,
  requestPasswordResetEmail,
  verifyPasswordResetCode,
} from '../services/gasApi';
import { GAS_WEBAPP_URL, GAS_API_SECRET, HAS_CLOUD_BACKEND } from '../config/cloudConfig';

const STORAGE_KEY = 'sdit_mi_rapor_live_v2';
const AUTO_SAVE_KEY = 'sdit_mi_autosave_enabled_v1';
const SESSION_KEY = 'sdit_mi_auth_session_v1';
const ADMIN_PASS_KEY = 'sdit_mi_admin_passcode_v1';

const RaporContext = createContext(null);

function createEmptyAbsensi() {
  const obj = {};
  ALL_MONTHS.forEach((m) => {
    obj[m] = { s: 0, i: 0, a: 0 };
  });
  return obj;
}

function createEmptyClassSubjects(masterSubjects = []) {
  return masterSubjects.map((ms) => ({
    kode: ms.kode,
    nama: ms.nama,
    kkm: ms.kkm ?? 65,
    ownerType: ms.ownerType || 'wali_kelas',
    bobot: { ...(ms.globalBobot || { formatif: 60, sts: 20, sas: 20 }) },
    includeFormatif: ms.includeFormatif !== false,
    bobotTp: { ...(ms.globalBobotTp || { formatif: 50, sumatif: 50 }) },
    bobotFormatif: { ...(ms.globalBobotFormatif || { tp: 70, uh: 30 }) },
    babs: [1, 2, 3].map((i) => ({
      id: `bab${i}`,
      nama: `BAB ${i}`,
      capaianBab: '',
      tps: [1, 2].map((t) => ({
        id: `bab${i}-tp${t}`,
        kode: `TP ${i}.${t}`,
        deskripsi: '',
      })),
    })),
    ulanganHarian: [1, 2, 3].map((i) => ({
      id: `uh${i}`,
      nama: `Ulangan Harian ${i}`,
      mode: 'bab',
      babId: `bab${i}`,
      tpIds: [`bab${i}-tp1`, `bab${i}-tp2`],
    })),
  }));
}

function buildClassObject(classIdInput) {
  const cid = String(classIdInput || '').trim();
  const numMatch = cid.match(/\d+/);
  const tingkat = numMatch ? Number(numMatch[0]) : 1;
  const fase = tingkat <= 2 ? 'A' : tingkat <= 4 ? 'B' : 'C';
  return { id: cid, nama: cid, tingkat, fase, waliKelasId: '' };
}

function ensurePeriodStore(prevData, periodKey) {
  if (prevData.periodData?.[periodKey]) {
    return prevData.periodData[periodKey];
  }
  const yearPrefix = String(periodKey || '').split('__')[0];
  // Hanya clone struktur mapel/kelas dari semester lain di TAHUN AKADEMIK YANG SAMA
  const sameYearKeys = Object.keys(prevData.periodData || {}).filter((k) =>
    k.startsWith(`${yearPrefix}__`)
  );
  const templateStore = sameYearKeys.length ? prevData.periodData[sameYearKeys[0]] : null;

  const classConfigs = {};
  (prevData.classes || []).forEach((cls) => {
    if (templateStore?.classConfigs?.[cls.id]) {
      classConfigs[cls.id] = structuredClone(templateStore.classConfigs[cls.id]);
    } else {
      classConfigs[cls.id] = { subjects: createEmptyClassSubjects(prevData.masterSubjects) };
    }
  });

  const absensi = {};
  const grades = {};
  const ekskulData = {};
  const profilNilai = {};
  (prevData.students || []).forEach((st) => {
    absensi[st.id] = createEmptyAbsensi();
    grades[st.id] = {};
    ekskulData[st.id] = { STS: {}, SAS: {} };
    profilNilai[st.id] = { keimanan: 3, kemandirian: 3, kesehatan_fisik: 3, kesehatan_gizi: 3 };
  });

  return {
    classConfigs,
    grades,
    absensi,
    ekskulData,
    profilNilai,
    catatanWalasOverride: {},
    approvals: {},
    anabut: {},
    assessmentTpMappings: {},
    studentSnapshots: {},
  };
}

function loadInitialData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.classes) && parsed.periodData) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Gagal membaca localStorage, memakai seedData:', e);
  }
  return structuredClone(seedData);
}

export function RaporProvider({ children }) {
  const [data, setData] = useState(loadInitialData);
  const gasUrl = GAS_WEBAPP_URL;
  const gasSecret = GAS_API_SECRET;
  const [adminPasscode, setAdminPasscodeState] = useState(
    () => loadInitialData()?.school?.adminPasscode || localStorage.getItem(ADMIN_PASS_KEY) || 'admin123'
  );
  const [isCloudBooting, setIsCloudBooting] = useState(() =>
    Boolean(HAS_CLOUD_BACKEND && !localStorage.getItem(STORAGE_KEY))
  );

  // Route path & search ('/' or '/admin' or '/verify?...')
  const [routePath, setRoutePath] = useState(() => window.location.pathname || '/');
  const [routeSearch, setRouteSearch] = useState(() => window.location.search || '');

  useEffect(() => {
    const onPop = () => {
      setRoutePath(window.location.pathname || '/');
      setRouteSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateRoute = useCallback((fullPath) => {
    const url = new URL(fullPath, window.location.origin);
    if (window.location.pathname + window.location.search !== url.pathname + url.search) {
      window.history.pushState({}, '', url.pathname + url.search);
    }
    setRoutePath(url.pathname);
    setRouteSearch(url.search);
  }, []);

  // Auth & Superadmin Bypass state (starts unauthenticated until user picks role on Landing or logs in via /admin)
  const [baseUser, setBaseUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return null;
  });
  const [bypassSession, setBypassSession] = useState(null);

  const isAuthenticated = Boolean(baseUser);
  const activeUser = bypassSession?.user || baseUser;
  const isBypassing = Boolean(bypassSession);
  const isSuperadminBase = baseUser?.role === 'superadmin';

  const [activeClassId, setActiveClassId] = useState(() => {
    const init = loadInitialData();
    return init.classes?.[0]?.id || '';
  });
  const [selectedStudentId, setSelectedStudentId] = useState(() => {
    const init = loadInitialData();
    return init.students?.[0]?.id || '';
  });

  // Orang tua viewing period override (can browse historical tahun akademik & semester)
  const [viewPeriodOverride, setViewPeriodOverride] = useState(null);

  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    const saved = localStorage.getItem(AUTO_SAVE_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const skipDirtyRef = useRef(true);
  const isPushingRef = useRef(false);
  const autoSaveTimerRef = useRef({});
  const [syncStatus, setSyncStatus] = useState('local');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (skipDirtyRef.current) {
        skipDirtyRef.current = false;
      } else {
        setHasUnsavedChanges(true);
      }
    } catch (e) {
      console.error('Gagal menyimpan ke localStorage:', e);
      addToast('Penyimpanan browser penuh. Kompres gambar Kop/Logo atau simpan ke Google Sheets.', 'error');
    }
  }, [data, addToast]);

  useEffect(() => {
    localStorage.setItem(AUTO_SAVE_KEY, String(autoSaveEnabled));
  }, [autoSaveEnabled]);

  useEffect(() => {
    localStorage.setItem(ADMIN_PASS_KEY, adminPasscode);
  }, [adminPasscode]);

  const setAdminPasscode = useCallback((nextPass) => {
    const clean = String(nextPass || '');
    setAdminPasscodeState(clean);
    setData((prev) => ({
      ...prev,
      school: { ...prev.school, adminPasscode: clean },
    }));
  }, []);

  useEffect(() => {
    try {
      if (baseUser) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(baseUser));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [baseUser]);

  // Synchronize activeClassId & selectedStudentId when switching user/bypass
  useEffect(() => {
    if (!activeUser) return;
    if (activeUser.role === 'wali_kelas' && activeUser.classId) {
      setActiveClassId(activeUser.classId);
    } else if (activeUser.role === 'guru_mapel') {
      const allowed = activeUser.assignedClasses || [];
      if (allowed.length > 0 && !allowed.includes(activeClassId)) {
        setActiveClassId(allowed[0]);
      }
    } else if (activeUser.role === 'orang_tua' && bypassSession?.studentId) {
      const st = data.students.find((s) => s.id === bypassSession.studentId);
      if (st) {
        setActiveClassId(st.classId);
        setSelectedStudentId(st.id);
      }
    }
  }, [activeUser, bypassSession, activeClassId, data.students]);

  // Keep selectedStudentId inside activeClassId for non-parent views
  useEffect(() => {
    if (activeUser?.role === 'orang_tua') return;
    const classStudents = data.students.filter((s) => s.classId === activeClassId);
    if (classStudents.length > 0 && !classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0].id);
    }
  }, [activeClassId, data.students, selectedStudentId, activeUser?.role]);

  const effectiveAcademic = viewPeriodOverride || data.academicPeriod;
  const activePeriodKey = getPeriodKey(
    effectiveAcademic.tahunAkademik,
    effectiveAcademic.semester
  );
  const activeSubPeriode = effectiveAcademic.subPeriode || data.academicPeriod.subPeriode || 'SAS';
  const currentPeriodStore = useMemo(
    () => ensurePeriodStore(data, activePeriodKey),
    [data, activePeriodKey]
  );

  // If viewing archive / parent portal, prefer historical snapshot classId if stored
  const archivedStudentClassId =
    currentPeriodStore?.studentSnapshots?.[selectedStudentId]?.classId || '';
  const legerClassId =
    (activeUser?.role === 'orang_tua' || viewPeriodOverride) && archivedStudentClassId
      ? archivedStudentClassId
      : activeClassId;

  // Computed Leger for activeClassId (or archived class for parent view)
  const leger = useMemo(
    () =>
      calcClassLeger({
        students: data.students,
        classId: legerClassId,
        periodStore: currentPeriodStore,
        masterSubjects: data.masterSubjects,
        predikatRules: data.predikatRules,
        ekskulList: data.ekskulList,
        profilRubrik: data.profilRubrik,
        semester: effectiveAcademic.semester,
        deskripsiMode: data.school?.deskripsiMode || 'tp',
      }),
    [
      data.students,
      legerClassId,
      currentPeriodStore,
      data.masterSubjects,
      data.predikatRules,
      data.ekskulList,
      data.profilRubrik,
      effectiveAcademic.semester,
      data.school?.deskripsiMode,
    ]
  );

  // School-wide monitoring (for Kepala Sekolah & Superadmin)
  const schoolMonitoring = useMemo(
    () => calcSchoolMonitoring(data, activePeriodKey),
    [data, activePeriodKey]
  );

  // --- Auth & Bypass ---
  const loginAsUser = useCallback(
    (userObj) => {
      if (userObj?.status === 'nonaktif') {
        addToast('Akun ini berstatus NONAKTIF. Hubungi Superadmin untuk mengaktifkan kembali.', 'error');
        return;
      }
      setBypassSession(null);
      setViewPeriodOverride(null);
      setBaseUser(userObj);
      if (userObj.role === 'orang_tua' && userObj.studentId) {
        const st = data.students.find((s) => s.id === userObj.studentId);
        if (st) {
          setActiveClassId(st.classId);
          setSelectedStudentId(st.id);
        }
      }
      addToast(`Selamat datang, ${userObj.nama}`, 'success');
    },
    [data.students, addToast]
  );

  const verifyTeacherPin = useCallback(
    (userObj, pinInput) => {
      const locks = data.governanceLocks || {};
      if (!locks.requireLoginPin) return true;
      const expected = String(userObj?.accessPin || locks.defaultTeacherPin || '123456').trim();
      const valid = String(pinInput || '').trim() === expected;
      if (!valid) {
        addToast('PIN Akses tidak sesuai. Hubungi Superadmin jika lupa PIN.', 'error');
      }
      return valid;
    },
    [data.governanceLocks, addToast]
  );

  const verifyStudentAccess = useCallback(
    (studentObj, nisInput) => {
      const locks = data.governanceLocks || {};
      if (!locks.requireLoginPin) return true;
      const clean = String(nisInput || '').trim();
      if (!clean) {
        addToast('Masukkan NIS atau NISN siswa untuk verifikasi akses.', 'error');
        return false;
      }
      const matchesNis = studentObj?.nis && String(studentObj.nis).trim() === clean;
      const matchesNisn = studentObj?.nisn && String(studentObj.nisn).trim() === clean;
      const matchesPin = studentObj?.accessPin && String(studentObj.accessPin).trim() === clean;
      if (!matchesNis && !matchesNisn && !matchesPin) {
        addToast('NIS / NISN tidak cocok dengan data siswa tersebut.', 'error');
        return false;
      }
      return true;
    },
    [data.governanceLocks, addToast]
  );

  const authenticateUserWithPassword = useCallback(
    (identifierInput, passwordInput) => {
      const idNorm = String(identifierInput || '').trim().toLowerCase();
      const pw = String(passwordInput || '');
      if (!idNorm || !pw) {
        addToast('Masukkan username/email dan password Anda.', 'error');
        return { ok: false };
      }

      const matched = data.users.find((u) => {
        if (u.role === 'superadmin') return false;
        const uname = String(u.username || '').trim().toLowerCase();
        const uemail = String(u.email || '').trim().toLowerCase();
        return (uname && uname === idNorm) || (uemail && uemail === idNorm);
      });

      if (!matched) {
        addToast('Username atau email tidak ditemukan. Pastikan akun sudah dibuat Admin.', 'error');
        return { ok: false };
      }

      if (matched.status === 'nonaktif') {
        addToast('Akun Anda berstatus NONAKTIF. Hubungi Superadmin untuk mengaktifkan kembali.', 'error');
        return { ok: false };
      }

      if (!matched.password || String(matched.password) !== pw) {
        addToast('Password tidak sesuai. Gunakan Lupa Password atau minta reset ke Admin/Wali Kelas.', 'error');
        return { ok: false };
      }

      loginAsUser(matched);
      return { ok: true, user: matched };
    },
    [data.users, loginAsUser, addToast]
  );

  const requestForgotPassword = useCallback(
    async (identifierInput) => {
      const idNorm = String(identifierInput || '').trim().toLowerCase();
      if (!idNorm) {
        addToast('Masukkan username atau email terdaftar.', 'error');
        return { ok: false };
      }
      const matched = data.users.find((u) => {
        if (u.role === 'superadmin') return false;
        const uname = String(u.username || '').trim().toLowerCase();
        const uemail = String(u.email || '').trim().toLowerCase();
        return (uname && uname === idNorm) || (uemail && uemail === idNorm);
      });

      if (!matched) {
        addToast('Akun dengan username/email tersebut tidak ditemukan.', 'error');
        return { ok: false };
      }
      if (!matched.email) {
        addToast('Akun ini belum memiliki alamat email. Hubungi Admin atau Wali Kelas untuk reset password manual.', 'error');
        return { ok: false };
      }
      if (!gasUrl) {
        addToast('Backend Google Apps Script belum terhubung untuk kirim email. Minta Admin atau Wali Kelas mereset password secara manual.', 'error');
        return { ok: false };
      }
      try {
        await requestPasswordResetEmail(
          gasUrl,
          {
            email: matched.email,
            nama: matched.nama,
            schoolName: data.school?.nama || 'SDIT Mutiara Insan',
          },
          gasSecret
        );
        addToast(`Kode verifikasi reset password dikirim ke email ${matched.email}.`, 'success');
        return { ok: true, email: matched.email, userId: matched.id };
      } catch (err) {
        addToast(err.message || 'Gagal mengirim email reset password.', 'error');
        return { ok: false };
      }
    },
    [data.users, data.school?.nama, gasUrl, gasSecret, addToast]
  );

  const confirmForgotPasswordReset = useCallback(
    async ({ email, code, newPassword }) => {
      const cleanPw = String(newPassword || '').trim();
      if (cleanPw.length < 4) {
        addToast('Password baru minimal 4 karakter.', 'error');
        return false;
      }
      try {
        await verifyPasswordResetCode(gasUrl, { email, code }, gasSecret);
        const nextUsers = data.users.map((u) =>
          String(u.email || '').trim().toLowerCase() === String(email || '').trim().toLowerCase()
            ? { ...u, password: cleanPw }
            : u
        );
        const nextData = { ...data, users: nextUsers };
        setData(nextData);
        if (gasUrl) {
          pushDataToSheets(gasUrl, nextData, gasSecret).catch(() => {});
        }
        addToast('Password berhasil diperbarui! Silakan login dengan password baru.', 'success');
        return true;
      } catch (err) {
        addToast(err.message || 'Kode verifikasi reset password tidak valid.', 'error');
        return false;
      }
    },
    [data, gasUrl, gasSecret, addToast]
  );

  const loginAsSuperadmin = useCallback(
    (passcodeInput) => {
      if (passcodeInput !== adminPasscode) {
        addToast('Passcode Admin tidak sesuai.', 'error');
        return false;
      }
      const adminUser =
        data.users.find((u) => u.role === 'superadmin') || {
          id: 'superadmin-1',
          nama: 'Super Admin',
          role: 'superadmin',
          jabatan: 'Super Admin E-Rapor',
        };
      setBypassSession(null);
      setViewPeriodOverride(null);
      setBaseUser(adminUser);
      addToast(`Login Superadmin berhasil (${adminUser.nama}).`, 'success');
      return true;
    },
    [adminPasscode, data.users, addToast]
  );

  const logout = useCallback(() => {
    setBypassSession(null);
    setViewPeriodOverride(null);
    setBaseUser(null);
    navigateRoute('/');
    addToast('Anda telah keluar ke Laman Utama.', 'info');
  }, [navigateRoute, addToast]);

  const switchBaseRole = useCallback(
    (userOrRoleConfig) => {
      setBypassSession(null);
      setViewPeriodOverride(null);
      setBaseUser(userOrRoleConfig);
      if (userOrRoleConfig.role === 'orang_tua' && userOrRoleConfig.studentId) {
        const st = data.students.find((s) => s.id === userOrRoleConfig.studentId);
        if (st) {
          setActiveClassId(st.classId);
          setSelectedStudentId(st.id);
        }
      }
      addToast(`Masuk sebagai ${userOrRoleConfig.nama} (${userOrRoleConfig.jabatan || userOrRoleConfig.role})`, 'info');
    },
    [data.students, addToast]
  );

  const startBypass = useCallback(
    (targetUser, studentId = null) => {
      if (!isSuperadminBase) return;
      setViewPeriodOverride(null);
      setBypassSession({ user: targetUser, studentId });
      if (targetUser.role === 'orang_tua' && studentId) {
        const st = data.students.find((s) => s.id === studentId);
        if (st) {
          setActiveClassId(st.classId);
          setSelectedStudentId(st.id);
        }
      }
      addToast(`Bypass Superadmin aktif sebagai ${targetUser.nama}`, 'info');
    },
    [isSuperadminBase, data.students, addToast]
  );

  const exitBypass = useCallback(() => {
    setBypassSession(null);
    setViewPeriodOverride(null);
    addToast('Kembali ke akun Superadmin.', 'info');
  }, [addToast]);

  // --- Superadmin Period & School Settings ---
  const updateSchool = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      school: { ...prev.school, ...patch },
    }));
  }, []);

  const updateThemeColors = useCallback((colorPatch) => {
    setData((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        themeColors: {
          sidebarBg: '#14261C',
          accentColor: '#8CE000',
          canvasBg: '#EFF4EE',
          ...(prev.school?.themeColors || {}),
          ...colorPatch,
        },
      },
    }));
  }, []);

  const updateLandingSettings = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        landingSettings: {
          ...(prev.school?.landingSettings || {}),
          ...patch,
        },
      },
    }));
  }, []);

  const updateAcademicPeriod = useCallback(
    (patch) => {
      setData((prev) => {
        const curYear = prev.academicPeriod?.tahunAkademik || '2026/2027';
        const nextPeriod = { ...prev.academicPeriod, ...patch };
        const nextYear = nextPeriod.tahunAkademik || curYear;
        const years = new Set(prev.academicPeriod.availableYears || []);
        if (nextYear) years.add(nextYear);
        nextPeriod.availableYears = Array.from(years).sort();

        let nextStudents = prev.students;
        let nextClasses = prev.classes;
        let nextMasterSubjects = prev.masterSubjects;
        const nextYearRosters = { ...(prev.yearRosters || {}) };

        // Jika berpindah tahun akademik, arsipkan tahun lama & muat tahun tujuan (kosong jika tahun baru)
        if (nextYear !== curYear) {
          nextYearRosters[curYear] = {
            students: structuredClone(prev.students || []),
            classes: structuredClone(prev.classes || []),
            masterSubjects: structuredClone(prev.masterSubjects || []),
          };
          if (nextYearRosters[nextYear]) {
            nextStudents = structuredClone(nextYearRosters[nextYear].students || []);
            nextClasses = structuredClone(nextYearRosters[nextYear].classes || []);
            nextMasterSubjects = structuredClone(nextYearRosters[nextYear].masterSubjects || []);
          } else {
            // Tahun ajaran baru dimulai KOSONG dari 0
            nextStudents = [];
            nextClasses = [];
            nextMasterSubjects = [];
            nextYearRosters[nextYear] = { students: [], classes: [], masterSubjects: [] };
          }
        }

        const draftPrev = {
          ...prev,
          students: nextStudents,
          classes: nextClasses,
          masterSubjects: nextMasterSubjects,
        };
        const key = getPeriodKey(nextYear, nextPeriod.semester);
        const ensuredStore = ensurePeriodStore(draftPrev, key);

        return {
          ...draftPrev,
          academicPeriod: nextPeriod,
          yearRosters: nextYearRosters,
          periodData: {
            ...prev.periodData,
            [key]: ensuredStore,
          },
        };
      });
      if (patch?.tahunAkademik) {
        setSelectedStudentId('');
      }
      addToast('Periode rapor akademik diperbarui.', 'success');
    },
    [addToast]
  );

  const setActiveSubPeriode = useCallback((subPeriode) => {
    setData((prev) => ({
      ...prev,
      academicPeriod: { ...prev.academicPeriod, subPeriode },
    }));
  }, []);

  const updatePredikatRules = useCallback((rules) => {
    setData((prev) => ({ ...prev, predikatRules: rules }));
  }, []);

  // --- Superadmin Governance Locks (Bobot Penilaian & Poin Anabut) ---
  const updateGovernanceLocks = useCallback((patch) => {
    setData((prev) => ({
      ...prev,
      governanceLocks: {
        lockBobotAll: false,
        unlockedBobotTeachers: [],
        lockAnabutAll: false,
        unlockedAnabutTeachers: [],
        ...(prev.governanceLocks || {}),
        ...patch,
      },
    }));
  }, []);

  const applyDefaultBobotToAllSubjects = useCallback(
    ({ bobot, includeFormatif, bobotTp }) => {
      setData((prev) => {
        const nextMaster = prev.masterSubjects.map((ms) => ({
          ...ms,
          globalBobot: { ...bobot },
          includeFormatif,
          globalBobotTp: { ...bobotTp },
        }));

        const nextPeriodData = { ...(prev.periodData || {}) };
        const curStore = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...(curStore.classConfigs || {}) };
        Object.keys(nextConfigs).forEach((cid) => {
          const cfg = nextConfigs[cid] || { subjects: [] };
          nextConfigs[cid] = {
            ...cfg,
            subjects: (cfg.subjects || []).map((s) => ({
              ...s,
              bobot: { ...bobot },
              includeFormatif,
              bobotTp: { ...bobotTp },
            })),
          };
        });
        nextPeriodData[activePeriodKey] = {
          ...curStore,
          classConfigs: nextConfigs,
        };

        return {
          ...prev,
          masterSubjects: nextMaster,
          periodData: nextPeriodData,
        };
      });
      addToast('Standar bobot penilaian diterapkan ke seluruh mata pelajaran & kelas.', 'success');
    },
    [activePeriodKey, addToast]
  );

  const applyDefaultAnabutPointsToAllSessions = useCallback(
    ({ pointsConfig, useScale, scaleMin, scaleMax }) => {
      setData((prev) => {
        const nextLocks = {
          ...(prev.governanceLocks || {}),
          defaultAnabutPoints: pointsConfig,
          defaultAnabutScale: { useScale, scaleMin, scaleMax },
        };
        const curStore = ensurePeriodStore(prev, activePeriodKey);
        const nextAnabut = { ...(curStore.anabut || {}) };
        Object.keys(nextAnabut).forEach((k) => {
          nextAnabut[k] = {
            ...nextAnabut[k],
            pointsConfig: structuredClone(pointsConfig),
            useScale,
            scaleMin,
            scaleMax,
          };
        });
        return {
          ...prev,
          governanceLocks: nextLocks,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...curStore,
              anabut: nextAnabut,
            },
          },
        };
      });
      addToast('Standar poin & skala PAP Anabut diterapkan ke semua sesi aktif.', 'success');
    },
    [activePeriodKey, addToast]
  );

  const governanceLocks = data.governanceLocks || {};
  const isBobotLockedForActiveUser =
    activeUser?.role !== 'superadmin' &&
    Boolean(governanceLocks.lockBobotAll) &&
    !(governanceLocks.unlockedBobotTeachers || []).includes(activeUser?.id);

  const isAnabutLockedForActiveUser =
    activeUser?.role !== 'superadmin' &&
    Boolean(governanceLocks.lockAnabutAll) &&
    !(governanceLocks.unlockedAnabutTeachers || []).includes(activeUser?.id);

  // --- Superadmin User / Class / Teacher Mapping ---
  const addUser = useCallback(
    (userInput) => {
      const newUser = {
        id: `user-${Date.now()}`,
        status: 'aktif',
        ...userInput,
      };
      setData((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
      }));
      addToast(`Pengguna ${newUser.nama} berhasil ditambahkan.`, 'success');
      return newUser;
    },
    [addToast]
  );

  const toggleUserStatus = useCallback(
    (userId, nextStatus, statusNote = '') => {
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                status: nextStatus,
                statusNote: nextStatus === 'nonaktif' ? statusNote || '' : '',
              }
            : u
        ),
      }));
      addToast(
        nextStatus === 'nonaktif'
          ? 'Status akun diubah menjadi NONAKTIF (akses login ditutup).'
          : 'Status akun diaktifkan kembali.',
        'info'
      );
    },
    [addToast]
  );

  const updateUser = useCallback((userId, patch) => {
    setData((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
    }));
  }, []);

  const deleteUser = useCallback(
    (userId) => {
      setData((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));
      addToast('Pengguna dihapus.', 'info');
    },
    [addToast]
  );

  const resetUserPasswordManual = useCallback(
    (userId, newPassword) => {
      const cleanPw = String(newPassword || '').trim();
      if (cleanPw.length < 4) {
        addToast('Password baru minimal 4 karakter.', 'error');
        return false;
      }
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, password: cleanPw } : u)),
      }));
      addToast('Password pengguna berhasil direset manual.', 'success');
      return true;
    },
    [addToast]
  );

  const upsertParentAccountForStudent = useCallback(
    (studentObj, { username, email, password }) => {
      const cleanUname = String(username || '').trim();
      const cleanEmail = String(email || '').trim();
      const cleanPw = String(password || '').trim();
      if (!cleanUname && !cleanEmail) {
        addToast('Isi minimal Username atau Email untuk akun Orang Tua.', 'error');
        return false;
      }
      setData((prev) => {
        const idx = prev.users.findIndex(
          (u) => u.role === 'orang_tua' && u.studentId === studentObj.id
        );
        if (idx >= 0) {
          const nextUsers = [...prev.users];
          nextUsers[idx] = {
            ...nextUsers[idx],
            username: cleanUname || nextUsers[idx].username,
            email: cleanEmail,
            password: cleanPw || nextUsers[idx].password,
            classId: studentObj.classId,
            nama: studentObj.nama,
            jabatan: `Orang Tua / Siswa • ${studentObj.classId}`,
          };
          return { ...prev, users: nextUsers };
        }
        const created = {
          id: `ortu-${studentObj.id}-${Date.now().toString(36)}`,
          role: 'orang_tua',
          studentId: studentObj.id,
          classId: studentObj.classId,
          nama: studentObj.nama,
          jabatan: `Orang Tua / Siswa • ${studentObj.classId}`,
          username: cleanUname || `ortu.${studentObj.nis || studentObj.id}`,
          email: cleanEmail,
          password: cleanPw || '123456',
        };
        return { ...prev, users: [...prev.users, created] };
      });
      addToast(`Akun Orang Tua untuk ${studentObj.nama} disimpan.`, 'success');
      return true;
    },
    [addToast]
  );

  const bulkImportAccounts = useCallback(
    ({ accounts = [], waliMappings = {}, mapelMappings = {} }) => {
      if (!accounts.length) {
        addToast('Tidak ada baris akun valid di file Excel.', 'error');
        return;
      }
      setData((prev) => {
        const nextUsers = [...prev.users];
        const createdIdByUsername = {};

        accounts.forEach((acc) => {
          const unameLower = String(acc.username || '').trim().toLowerCase();
          const stMatchIdx = acc.studentId
            ? nextUsers.findIndex((u) => u.role === 'orang_tua' && u.studentId === acc.studentId)
            : nextUsers.findIndex((u) => String(u.username || '').trim().toLowerCase() === unameLower && unameLower);

          if (stMatchIdx >= 0) {
            nextUsers[stMatchIdx] = {
              ...nextUsers[stMatchIdx],
              ...acc,
              password: acc.password || nextUsers[stMatchIdx].password,
            };
            if (unameLower) createdIdByUsername[unameLower] = nextUsers[stMatchIdx].id;
          } else {
            const newId = `${acc.role}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            nextUsers.push({ id: newId, ...acc });
            if (unameLower) createdIdByUsername[unameLower] = newId;
          }
        });

        const nextClasses = prev.classes.map((c) => {
          const waliUname = waliMappings[c.id];
          if (waliUname && createdIdByUsername[waliUname]) {
            return { ...c, waliKelasId: createdIdByUsername[waliUname] };
          }
          return c;
        });

        const nextMaster = prev.masterSubjects.map((ms) => {
          const mapInfo = mapelMappings[ms.kode];
          if (mapInfo && createdIdByUsername[mapInfo.username]) {
            return {
              ...ms,
              ownerType: 'guru_mapel',
              guruMapelId: createdIdByUsername[mapInfo.username],
              assignedClasses: mapInfo.assignedClasses?.length
                ? mapInfo.assignedClasses
                : prev.classes.map((c) => c.id),
            };
          }
          return ms;
        });

        return {
          ...prev,
          users: nextUsers,
          classes: nextClasses,
          masterSubjects: nextMaster,
        };
      });
      addToast(`${accounts.length} akun pengguna berhasil diimpor & dipetakan.`, 'success');
    },
    [addToast]
  );

  const assignWaliKelas = useCallback(
    (classId, waliUserId) => {
      setData((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId ? { ...c, waliKelasId: waliUserId } : c
        ),
        users: prev.users.map((u) => {
          if (u.id === waliUserId) return { ...u, classId, jabatan: `Wali ${classId}` };
          if (u.role === 'wali_kelas' && u.classId === classId && u.id !== waliUserId) {
            return { ...u, classId: '' };
          }
          return u;
        }),
      }));
      addToast(`Wali kelas untuk ${classId} diperbarui.`, 'success');
    },
    [addToast]
  );

  const assignGuruMapel = useCallback(
    (subjectKode, guruUserId, assignedClasses) => {
      setData((prev) => ({
        ...prev,
        masterSubjects: prev.masterSubjects.map((ms) =>
          ms.kode === subjectKode
            ? {
                ...ms,
                ownerType: guruUserId ? 'guru_mapel' : 'wali_kelas',
                guruMapelId: guruUserId || '',
                assignedClasses: assignedClasses || ms.assignedClasses,
              }
            : ms
        ),
        users: prev.users.map((u) =>
          u.id === guruUserId
            ? {
                ...u,
                subjectKode,
                assignedClasses: assignedClasses || u.assignedClasses || [],
                jabatan: `Guru Mapel ${subjectKode}`,
              }
            : u
        ),
        periodData: {
          ...prev.periodData,
          [activePeriodKey]: (() => {
            const store = ensurePeriodStore(prev, activePeriodKey);
            const nextConfigs = { ...store.classConfigs };
            Object.keys(nextConfigs).forEach((cid) => {
              nextConfigs[cid] = {
                ...nextConfigs[cid],
                subjects: nextConfigs[cid].subjects.map((s) =>
                  s.kode === subjectKode
                    ? { ...s, ownerType: guruUserId ? 'guru_mapel' : 'wali_kelas' }
                    : s
                ),
              };
            });
            return { ...store, classConfigs: nextConfigs };
          })(),
        },
      }));
      addToast(`Pemetaan pengampu mapel ${subjectKode} diperbarui.`, 'success');
    },
    [activePeriodKey, addToast]
  );

  // --- Superadmin Dapodik Excel Import & Student CRUD ---
  const importDapodikStudents = useCallback(
    (importedStudents, replaceExisting = true) => {
      if (!importedStudents || importedStudents.length === 0) return;
      setData((prev) => {
        let nextStudents;
        if (replaceExisting) {
          // Merge keeping grades/absensi by NISN if exists
          const byNisn = new Map(prev.students.map((s) => [s.nisn, s]));
          nextStudents = importedStudents.map((imp) => {
            const existing = imp.nisn ? byNisn.get(imp.nisn) : null;
            return existing ? { ...imp, id: existing.id } : imp;
          });
        } else {
          const existingNisns = new Set(prev.students.map((s) => s.nisn).filter(Boolean));
          const additions = importedStudents.filter((s) => !s.nisn || !existingNisns.has(s.nisn));
          nextStudents = [...prev.students, ...additions];
        }

        // Re-number per class & ensure all classes exist
        const classSet = new Set(prev.classes.map((c) => c.id));
        const grouped = {};
        nextStudents.forEach((s) => {
          classSet.add(s.classId);
          if (!grouped[s.classId]) grouped[s.classId] = [];
          grouped[s.classId].push(s);
        });

        const numberedStudents = [];
        Object.keys(grouped)
          .sort()
          .forEach((cid) => {
            grouped[cid]
              .sort((a, b) => a.nama.localeCompare(b.nama))
              .forEach((st, idx) => {
                numberedStudents.push({ ...st, no: idx + 1 });
              });
          });

        const nextClasses = Array.from(classSet)
          .sort()
          .map((cid) => {
            const existingCls = prev.classes.find((c) => c.id === cid);
            if (existingCls) return existingCls;
            return buildClassObject(cid);
          });

        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...store.classConfigs };
        nextClasses.forEach((cls) => {
          if (!nextConfigs[cls.id]) {
            nextConfigs[cls.id] = { subjects: createEmptyClassSubjects(prev.masterSubjects) };
          }
        });

        const nextAbsensi = { ...store.absensi };
        const nextGrades = { ...store.grades };
        const nextEkskul = { ...store.ekskulData };
        const nextProfil = { ...store.profilNilai };
        numberedStudents.forEach((st) => {
          if (!nextAbsensi[st.id]) nextAbsensi[st.id] = createEmptyAbsensi();
          if (!nextGrades[st.id]) nextGrades[st.id] = {};
          if (!nextEkskul[st.id]) nextEkskul[st.id] = { STS: {}, SAS: {} };
          if (!nextProfil[st.id]) {
            nextProfil[st.id] = { keimanan: 3, kemandirian: 3, kesehatan_fisik: 3, kesehatan_gizi: 3 };
          }
        });

        return {
          ...prev,
          classes: nextClasses,
          students: numberedStudents,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
              absensi: nextAbsensi,
              grades: nextGrades,
              ekskulData: nextEkskul,
              profilNilai: nextProfil,
            },
          },
        };
      });
      setActiveClassId((cur) => cur || importedStudents[0]?.classId || '');
      addToast(`${importedStudents.length} data siswa Dapodik berhasil diimpor per kelas! Kelas otomatis terbuat.`, 'success');
    },
    [activePeriodKey, addToast]
  );

  const addClass = useCallback(
    ({ nama, tingkat, fase }) => {
      const cleanName = String(nama || '').trim();
      if (!cleanName) return false;
      let added = false;
      setData((prev) => {
        if (prev.classes.some((c) => c.id.toLowerCase() === cleanName.toLowerCase())) {
          return prev;
        }
        added = true;
        const baseObj = buildClassObject(cleanName);
        const clsObj = {
          ...baseObj,
          tingkat: Number(tingkat) || baseObj.tingkat,
          fase: ['A', 'B', 'C'].includes(String(fase || '').toUpperCase())
            ? String(fase).toUpperCase()
            : baseObj.fase,
        };
        const nextClasses = [...prev.classes, clsObj].sort((a, b) => a.id.localeCompare(b.id));
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...store.classConfigs };
        if (!nextConfigs[clsObj.id]) {
          nextConfigs[clsObj.id] = { subjects: createEmptyClassSubjects(prev.masterSubjects) };
        }
        return {
          ...prev,
          classes: nextClasses,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
            },
          },
        };
      });
      if (!added) {
        addToast(`Kelas "${cleanName}" sudah terdaftar.`, 'error');
        return false;
      }
      setActiveClassId((cur) => cur || cleanName);
      addToast(`Kelas "${cleanName}" berhasil dibuat.`, 'success');
      return true;
    },
    [activePeriodKey, addToast]
  );

  const bulkImportClasses = useCallback(
    (classRows = [], replaceExisting = false) => {
      if (!classRows.length) {
        addToast('Tidak ada baris kelas valid pada file Excel.', 'error');
        return;
      }
      setData((prev) => {
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = replaceExisting ? {} : { ...(store.classConfigs || {}) };
        let nextClasses = replaceExisting ? [] : [...(prev.classes || [])];

        classRows.forEach((r) => {
          const cid = String(r.id || r.nama || '').trim();
          if (!cid) return;
          const idx = nextClasses.findIndex((c) => c.id.toLowerCase() === cid.toLowerCase());
          const base = buildClassObject(cid);
          const merged = {
            ...base,
            ...(idx >= 0 ? nextClasses[idx] : {}),
            tingkat: Number(r.tingkat) || base.tingkat,
            fase: ['A', 'B', 'C'].includes(String(r.fase || '').toUpperCase())
              ? String(r.fase).toUpperCase()
              : base.fase,
          };
          if (idx >= 0) nextClasses[idx] = merged;
          else nextClasses.push(merged);
          if (!nextConfigs[merged.id]) {
            nextConfigs[merged.id] = { subjects: createEmptyClassSubjects(prev.masterSubjects) };
          }
        });

        nextClasses.sort((a, b) => a.id.localeCompare(b.id));
        return {
          ...prev,
          classes: nextClasses,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
            },
          },
        };
      });
      setActiveClassId((cur) => cur || classRows[0]?.id || '');
      addToast(`${classRows.length} kelas/rombel berhasil diimpor.`, 'success');
    },
    [activePeriodKey, addToast]
  );

  const deleteClass = useCallback(
    (classId) => {
      setData((prev) => {
        const studentCount = prev.students.filter((s) => s.classId === classId).length;
        if (studentCount > 0) {
          addToast(
            `Kelas ${classId} masih memiliki ${studentCount} siswa. Pindahkan/hapus siswa terlebih dahulu.`,
            'error'
          );
          return prev;
        }
        const nextClasses = prev.classes.filter((c) => c.id !== classId);
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...(store.classConfigs || {}) };
        delete nextConfigs[classId];
        addToast(`Kelas ${classId} dihapus.`, 'info');
        return {
          ...prev,
          classes: nextClasses,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
            },
          },
        };
      });
      setActiveClassId((cur) => (cur === classId ? '' : cur));
    },
    [activePeriodKey, addToast]
  );

  const addStudent = useCallback(
    (studentInput) => {
      const targetClass = String(studentInput.classId || activeClassId || 'Kelas 1A').trim();
      setData((prev) => {
        const classStudents = prev.students.filter((s) => s.classId === targetClass);
        const nextNo = classStudents.length + 1;
        const newId = `siswa-${Date.now()}`;
        const newStudent = {
          id: newId,
          no: nextNo,
          nisn: studentInput.nisn || '',
          nis: studentInput.nis || '',
          nipd: studentInput.nis || '',
          nama: (studentInput.nama || '').trim().toUpperCase(),
          jk: studentInput.jk || 'L',
          classId: targetClass,
          tempatLahir: studentInput.tempatLahir || '',
          tanggalLahir: studentInput.tanggalLahir || '',
          agama: studentInput.agama || 'Islam',
          alamat: studentInput.alamat || '',
          hp: studentInput.hp || '',
          ayah: { nama: studentInput.ayahNama || '', pekerjaan: '' },
          ibu: { nama: studentInput.ibuNama || '', pekerjaan: '' },
          wali: { nama: '' },
        };
        const hasClass = prev.classes.some((c) => c.id === targetClass);
        const nextClasses = hasClass
          ? prev.classes
          : [...prev.classes, buildClassObject(targetClass)].sort((a, b) =>
              a.id.localeCompare(b.id)
            );
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...store.classConfigs };
        if (!nextConfigs[targetClass]) {
          nextConfigs[targetClass] = { subjects: createEmptyClassSubjects(prev.masterSubjects) };
        }
        return {
          ...prev,
          classes: nextClasses,
          students: [...prev.students, newStudent],
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
              absensi: { ...store.absensi, [newId]: createEmptyAbsensi() },
              grades: { ...store.grades, [newId]: {} },
              ekskulData: { ...store.ekskulData, [newId]: { STS: {}, SAS: {} } },
              profilNilai: {
                ...store.profilNilai,
                [newId]: { keimanan: 3, kemandirian: 3, kesehatan_fisik: 3, kesehatan_gizi: 3 },
              },
            },
          },
        };
      });
      setActiveClassId((cur) => cur || targetClass);
      addToast('Siswa baru berhasil ditambahkan & kelas disiapkan.', 'success');
    },
    [activeClassId, activePeriodKey, addToast]
  );

  const updateStudent = useCallback(
    (id, patch) => {
      setData((prev) => {
        const nextClassId = patch.classId ? String(patch.classId).trim() : null;
        let nextClasses = prev.classes;
        if (nextClassId && !prev.classes.some((c) => c.id === nextClassId)) {
          nextClasses = [...prev.classes, buildClassObject(nextClassId)].sort((a, b) =>
            a.id.localeCompare(b.id)
          );
        }
        return {
          ...prev,
          classes: nextClasses,
          students: prev.students.map((s) =>
            s.id === id
              ? {
                  ...s,
                  ...patch,
                  classId: nextClassId || s.classId,
                  nama: patch.nama !== undefined ? patch.nama.toUpperCase() : s.nama,
                }
              : s
          ),
        };
      });
      addToast('Data siswa berhasil diperbarui.', 'success');
    },
    [addToast]
  );

  const deleteStudent = useCallback(
    (id) => {
      setData((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
      }));
      addToast('Siswa dihapus.', 'info');
    },
    [addToast]
  );

  const toggleStudentStatus = useCallback(
    (id, nextStatus, statusReason = '', statusNote = '') => {
      setData((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === id
            ? {
                ...s,
                status: nextStatus,
                statusReason: nextStatus === 'nonaktif' ? statusReason || 'Pindah Sekolah' : '',
                statusNote: nextStatus === 'nonaktif' ? statusNote || '' : '',
              }
            : s
        ),
      }));
      addToast(
        nextStatus === 'nonaktif'
          ? `Siswa dinonaktifkan (${statusReason || 'Lainnya'}).`
          : 'Status siswa diaktifkan kembali.',
        'info'
      );
    },
    [addToast]
  );

  /**
   * Archive sourceYear student rosters (preserving historical class/wali/ranks in periodData)
   * and promote/confirm active status + add pindahan students into targetYear.
   */
  const promoteStudentsToNewYear = useCallback(
    ({
      sourceYear,
      targetYear,
      targetSemester = 'Ganjil',
      promotionRows = [],
      pindahanStudents = [],
      carryOverMapel = true,
    }) => {
      if (!targetYear?.trim()) return;
      const cleanTargetYear = targetYear.trim();

      setData((prev) => {
        const curActiveYear = prev.academicPeriod?.tahunAkademik || '2026/2027';
        const srcRoster =
          sourceYear === curActiveYear || !prev.yearRosters?.[sourceYear]
            ? {
                students: prev.students,
                classes: prev.classes,
                masterSubjects: prev.masterSubjects,
              }
            : prev.yearRosters[sourceYear];

        // 1. Freeze historical snapshots in every period belonging to sourceYear
        const nextPeriodData = { ...(prev.periodData || {}) };
        Object.keys(nextPeriodData).forEach((pKey) => {
          if (sourceYear && !pKey.startsWith(`${sourceYear}__`)) return;
          const pStore = nextPeriodData[pKey];
          if (!pStore) return;
          const existingSnaps = pStore.studentSnapshots || {};
          if (Object.keys(existingSnaps).length === 0) {
            const snaps = {};
            (srcRoster.students || []).forEach((st) => {
              if (st.status === 'nonaktif') return;
              const cls = (srcRoster.classes || []).find((c) => c.id === st.classId);
              const wali = prev.users.find((u) => u.id === cls?.waliKelasId);
              snaps[st.id] = {
                classId: st.classId,
                no: st.no,
                fase: cls?.fase || 'A',
                waliKelasNama: wali?.nama || '',
              };
            });
            nextPeriodData[pKey] = { ...pStore, studentSnapshots: snaps };
          }
        });

        // Simpan arsip tahun sumber di yearRosters
        const nextYearRosters = {
          ...(prev.yearRosters || {}),
          [sourceYear || curActiveYear]: {
            students: structuredClone(srcRoster.students || []),
            classes: structuredClone(srcRoster.classes || []),
            masterSubjects: structuredClone(srcRoster.masterSubjects || []),
          },
        };

        // 2. Apply promotion & active status changes (hanya siswa yg dikonfirmasi aktif/alumni dibawa ke tahun baru)
        const promoMap = new Map(promotionRows.map((r) => [r.studentId, r]));
        let updatedStudents = (srcRoster.students || [])
          .map((st) => {
            const r = promoMap.get(st.id);
            if (!r) return null;
            return {
              ...st,
              classId: r.targetClassId || st.classId,
              status: r.aktif ? 'aktif' : 'nonaktif',
              statusReason: r.aktif ? '' : r.graduated ? 'Lulus' : 'Tidak Aktif',
            };
          })
          .filter(Boolean);

        // 3. Add manual transfer students (siswa pindahan)
        const addedPindahan = (pindahanStudents || []).map((ps, idx) => ({
          id: `siswa-pindahan-${Date.now()}-${idx}`,
          no: 999 + idx,
          nisn: ps.nisn || '',
          nis: ps.nis || '',
          nipd: ps.nis || '',
          nama: (ps.nama || '').trim().toUpperCase(),
          jk: ps.jk || 'L',
          classId: ps.classId || 'Kelas 1A',
          tempatLahir: ps.tempatLahir || '',
          tanggalLahir: ps.tanggalLahir || '',
          agama: 'Islam',
          alamat: ps.alamat || '',
          hp: ps.hp || '',
          sekolahAsal: ps.sekolahAsal || 'Pindahan',
          status: 'aktif',
          ayah: { nama: ps.ayahNama || '', pekerjaan: '' },
          ibu: { nama: ps.ibuNama || '', pekerjaan: '' },
          wali: { nama: '' },
        }));
        updatedStudents = [...updatedStudents, ...addedPindahan];

        // 4. Re-number active students per class & otomatis bentuk daftar kelas tahun baru dari siswa aktif
        const activeByClass = {};
        updatedStudents.forEach((st) => {
          if (st.status === 'nonaktif') return;
          if (!activeByClass[st.classId]) activeByClass[st.classId] = [];
          activeByClass[st.classId].push(st);
        });
        const noMap = new Map();
        Object.values(activeByClass).forEach((list) => {
          list.sort((a, b) => a.nama.localeCompare(b.nama)).forEach((st, idx) => {
            noMap.set(st.id, idx + 1);
          });
        });
        updatedStudents = updatedStudents.map((st) =>
          noMap.has(st.id) ? { ...st, no: noMap.get(st.id) } : st
        );

        const promotedClasses = Object.keys(activeByClass)
          .sort()
          .map((cid) => buildClassObject(cid));

        const nextMasterSubjects = carryOverMapel
          ? structuredClone(srcRoster.masterSubjects || []).map((ms) => ({
              ...ms,
              assignedClasses: promotedClasses.map((c) => c.id),
            }))
          : [];

        // 5. Ensure target period store (nilai kosong siap diisi untuk tahun ajaran baru)
        const targetPeriodKey = getPeriodKey(cleanTargetYear, targetSemester);
        const classConfigs = {};
        promotedClasses.forEach((cls) => {
          classConfigs[cls.id] = {
            subjects: carryOverMapel ? createEmptyClassSubjects(nextMasterSubjects) : [],
          };
        });
        const absensi = {};
        const grades = {};
        const ekskulData = {};
        const profilNilai = {};
        updatedStudents.forEach((st) => {
          if (st.status === 'nonaktif') return;
          absensi[st.id] = createEmptyAbsensi();
          grades[st.id] = {};
          ekskulData[st.id] = { STS: {}, SAS: {} };
          profilNilai[st.id] = { keimanan: 3, kemandirian: 3, kesehatan_fisik: 3, kesehatan_gizi: 3 };
        });
        nextPeriodData[targetPeriodKey] = {
          classConfigs,
          grades,
          absensi,
          ekskulData,
          profilNilai,
          catatanWalasOverride: {},
          approvals: {},
          anabut: {},
          assessmentTpMappings: {},
          studentSnapshots: {},
        };

        nextYearRosters[cleanTargetYear] = {
          students: structuredClone(updatedStudents),
          classes: structuredClone(promotedClasses),
          masterSubjects: structuredClone(nextMasterSubjects),
        };

        const prevYears = prev.academicPeriod?.availableYears || ['2026/2027'];
        const nextYears = prevYears.includes(cleanTargetYear)
          ? prevYears
          : [...prevYears, cleanTargetYear];

        return {
          ...prev,
          classes: promotedClasses,
          masterSubjects: nextMasterSubjects,
          students: updatedStudents,
          yearRosters: nextYearRosters,
          academicPeriod: {
            ...prev.academicPeriod,
            tahunAkademik: cleanTargetYear,
            semester: targetSemester,
            subPeriode: 'STS',
            availableYears: nextYears,
          },
          periodData: nextPeriodData,
        };
      });

      addToast(
        `Arsip TA ${sourceYear} disimpan & TA ${cleanTargetYear} (${targetSemester}) otomatis terbentuk!`,
        'success'
      );
    },
    [addToast]
  );

  // --- Helper to mutate active periodStore ---
  const mutatePeriodStore = useCallback(
    (updater) => {
      setData((prev) => {
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextStore = updater(store, prev);
        return {
          ...prev,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: nextStore,
          },
        };
      });
    },
    [activePeriodKey]
  );

  // --- Subject, Bobot, BAB, TP, and UH Configuration ---
  // 1) Guru Mapel sets 1 global bobot across ALL classes for their mapel
  const updateMasterSubjectGlobalBobot = useCallback(
    (subjectKode, patch) => {
      setData((prev) => ({
        ...prev,
        masterSubjects: prev.masterSubjects.map((ms) =>
          ms.kode === subjectKode ? { ...ms, ...patch } : ms
        ),
      }));
    },
    []
  );

  // 2) Wali Kelas updates subject config for their class
  const updateClassSubjectConfig = useCallback(
    (classId, subjectKode, patch) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) =>
                s.kode === subjectKode ? { ...s, ...patch } : s
              ),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const addSubjectToClass = useCallback(
    (classId, { kode, nama, kkm = 65 }) => {
      const cleanKode = kode.trim();
      if (!cleanKode) return;
      setData((prev) => {
        const store = ensurePeriodStore(prev, activePeriodKey);
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        if (clsCfg.subjects.some((s) => s.kode.toLowerCase() === cleanKode.toLowerCase())) {
          addToast('Mata pelajaran sudah ada di kelas ini.', 'error');
          return prev;
        }
        const newSubj = {
          kode: cleanKode,
          nama: nama.trim() || cleanKode,
          kkm: Number(kkm) || 65,
          ownerType: 'wali_kelas',
          bobot: { formatif: 60, sts: 20, sas: 20 },
          includeFormatif: true,
          bobotTp: { formatif: 50, sumatif: 50 },
          bobotFormatif: { tp: 70, uh: 30 },
          babs: [1, 2, 3].map((i) => ({
            id: `bab${i}`,
            nama: `BAB ${i}`,
            capaianBab: '',
            tps: [
              { id: `bab${i}-tp1`, kode: `TP ${i}.1`, deskripsi: '' },
              { id: `bab${i}-tp2`, kode: `TP ${i}.2`, deskripsi: '' },
            ],
          })),
          ulanganHarian: [1, 2, 3].map((i) => ({
            id: `uh${i}`,
            nama: `Ulangan Harian ${i}`,
            mode: 'bab',
            babId: `bab${i}`,
            tpIds: [`bab${i}-tp1`, `bab${i}-tp2`],
          })),
        };
        const existsMaster = prev.masterSubjects.some(
          (m) => m.kode.toLowerCase() === cleanKode.toLowerCase()
        );
        const nextMaster = existsMaster
          ? prev.masterSubjects
          : [
              ...prev.masterSubjects,
              {
                kode: cleanKode,
                nama: newSubj.nama,
                ownerType: 'wali_kelas',
                guruMapelId: '',
                assignedClasses: prev.classes.map((c) => c.id),
                kkm: newSubj.kkm,
                globalBobot: newSubj.bobot,
                globalBobotFormatif: newSubj.bobotFormatif,
              },
            ];
        addToast(`Mapel ${newSubj.nama} ditambahkan ke ${classId}.`, 'success');
        return {
          ...prev,
          masterSubjects: nextMaster,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: {
                ...store.classConfigs,
                [classId]: {
                  ...clsCfg,
                  subjects: [...clsCfg.subjects, newSubj],
                },
              },
            },
          },
        };
      });
    },
    [activePeriodKey, addToast]
  );

  const bulkImportClassSubjects = useCallback(
    (rows = [], replaceExisting = false) => {
      if (!rows.length) {
        addToast('Tidak ada baris kelompok mata pelajaran valid di file Excel.', 'error');
        return;
      }
      setData((prev) => {
        const store = ensurePeriodStore(prev, activePeriodKey);
        const nextConfigs = { ...(store.classConfigs || {}) };
        let nextClasses = [...(prev.classes || [])];
        const nextMaster = [...(prev.masterSubjects || [])];

        if (replaceExisting) {
          const targetedClasses = new Set(rows.map((r) => r.classId));
          targetedClasses.forEach((cid) => {
            nextConfigs[cid] = { subjects: [] };
          });
        }

        rows.forEach((r) => {
          const cid = String(r.classId || '').trim();
          const kode = String(r.kode || '').trim();
          if (!cid || !kode) return;

          if (!nextClasses.some((c) => c.id === cid)) {
            nextClasses.push(buildClassObject(cid));
          }
          const clsCfg = nextConfigs[cid] || { subjects: [] };
          const curSubjects = [...(clsCfg.subjects || [])];
          const existingIdx = curSubjects.findIndex(
            (s) => s.kode.toLowerCase() === kode.toLowerCase()
          );

          const baseSubj = {
            kode,
            nama: r.nama || kode,
            kkm: Number(r.kkm) || 65,
            ownerType: r.ownerType === 'guru_mapel' ? 'guru_mapel' : 'wali_kelas',
            bobot: r.bobot || { formatif: 60, sts: 20, sas: 20 },
            includeFormatif: r.includeFormatif !== false,
            bobotTp: { formatif: 50, sumatif: 50 },
            bobotFormatif: { tp: 70, uh: 30 },
            babs: [1, 2, 3].map((i) => ({
              id: `bab${i}`,
              nama: `BAB ${i}`,
              capaianBab: '',
              tps: [
                { id: `bab${i}-tp1`, kode: `TP ${i}.1`, deskripsi: '' },
                { id: `bab${i}-tp2`, kode: `TP ${i}.2`, deskripsi: '' },
              ],
            })),
            ulanganHarian: [1, 2, 3].map((i) => ({
              id: `uh${i}`,
              nama: `Ulangan Harian ${i}`,
              mode: 'bab',
              babId: `bab${i}`,
              tpIds: [`bab${i}-tp1`, `bab${i}-tp2`],
            })),
          };

          if (existingIdx >= 0) {
            curSubjects[existingIdx] = {
              ...curSubjects[existingIdx],
              nama: baseSubj.nama,
              kkm: baseSubj.kkm,
              ownerType: baseSubj.ownerType,
              bobot: baseSubj.bobot,
              includeFormatif: baseSubj.includeFormatif,
            };
          } else {
            curSubjects.push(baseSubj);
          }
          nextConfigs[cid] = { ...clsCfg, subjects: curSubjects };

          const mIdx = nextMaster.findIndex((m) => m.kode.toLowerCase() === kode.toLowerCase());
          if (mIdx >= 0) {
            const assignedSet = new Set([...(nextMaster[mIdx].assignedClasses || []), cid]);
            nextMaster[mIdx] = {
              ...nextMaster[mIdx],
              nama: baseSubj.nama,
              kkm: baseSubj.kkm,
              ownerType: nextMaster[mIdx].guruMapelId ? 'guru_mapel' : baseSubj.ownerType,
              assignedClasses: Array.from(assignedSet),
            };
          } else {
            nextMaster.push({
              kode,
              nama: baseSubj.nama,
              ownerType: baseSubj.ownerType,
              guruMapelId: '',
              assignedClasses: [cid],
              kkm: baseSubj.kkm,
              includeFormatif: baseSubj.includeFormatif,
              globalBobotTp: baseSubj.bobotTp,
              globalBobot: baseSubj.bobot,
              babs: [],
            });
          }
        });

        nextClasses.sort((a, b) => a.id.localeCompare(b.id));
        return {
          ...prev,
          classes: nextClasses,
          masterSubjects: nextMaster,
          periodData: {
            ...prev.periodData,
            [activePeriodKey]: {
              ...store,
              classConfigs: nextConfigs,
            },
          },
        };
      });
      addToast(`${rows.length} baris kelompok mata pelajaran per kelas berhasil diimpor.`, 'success');
    },
    [activePeriodKey, addToast]
  );

  const removeSubjectFromClass = useCallback(
    (classId, subjectKode) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.filter((s) => s.kode !== subjectKode),
            },
          },
        };
      });
      addToast(`Mapel ${subjectKode} dihapus dari ${classId}.`, 'info');
    },
    [mutatePeriodStore, addToast]
  );

  const setBabCount = useCallback(
    (classId, subjectKode, count) => {
      const target = Math.min(12, Math.max(1, parseInt(count || '1', 10) || 1));
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        const nextSubjects = clsCfg.subjects.map((s) => {
          if (s.kode !== subjectKode) return s;
          const cur = [...(s.babs || [])];
          if (cur.length < target) {
            for (let i = cur.length + 1; i <= target; i++) {
              cur.push({
                id: `bab${i}`,
                nama: `BAB ${i}`,
                capaianBab: '',
                tps: [
                  { id: `bab${i}-tp1`, kode: `TP ${i}.1`, deskripsi: '' },
                  { id: `bab${i}-tp2`, kode: `TP ${i}.2`, deskripsi: '' },
                ],
              });
            }
          } else if (cur.length > target) {
            cur.length = target;
          }
          return { ...s, babs: cur };
        });
        return {
          ...store,
          classConfigs: { ...store.classConfigs, [classId]: { ...clsCfg, subjects: nextSubjects } },
        };
      });
    },
    [mutatePeriodStore]
  );

  const setTpCountInBab = useCallback(
    (classId, subjectKode, babId, count) => {
      const target = Math.min(10, Math.max(1, parseInt(count || '1', 10) || 1));
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        const nextSubjects = clsCfg.subjects.map((s) => {
          if (s.kode !== subjectKode) return s;
          const babIdx = (s.babs || []).findIndex((b) => b.id === babId) + 1 || 1;
          return {
            ...s,
            babs: s.babs.map((b) => {
              if (b.id !== babId) return b;
              const cur = [...(b.tps || [])];
              if (cur.length < target) {
                for (let i = cur.length + 1; i <= target; i++) {
                  cur.push({
                    id: `${babId}-tp${i}`,
                    kode: `TP ${babIdx}.${i}`,
                    deskripsi: '',
                  });
                }
              } else if (cur.length > target) {
                cur.length = target;
              }
              return { ...b, tps: cur };
            }),
          };
        });
        return {
          ...store,
          classConfigs: { ...store.classConfigs, [classId]: { ...clsCfg, subjects: nextSubjects } },
        };
      });
    },
    [mutatePeriodStore]
  );

  const updateBabName = useCallback(
    (classId, subjectKode, babId, nama) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) =>
                s.kode === subjectKode
                  ? { ...s, babs: s.babs.map((b) => (b.id === babId ? { ...b, nama } : b)) }
                  : s
              ),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const updateBabCapaian = useCallback(
    (classId, subjectKode, babId, capaianBab) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) =>
                s.kode === subjectKode
                  ? { ...s, babs: s.babs.map((b) => (b.id === babId ? { ...b, capaianBab } : b)) }
                  : s
              ),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const updateTpDeskripsi = useCallback(
    (classId, subjectKode, babId, tpId, deskripsi) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) =>
                s.kode === subjectKode
                  ? {
                      ...s,
                      babs: s.babs.map((b) =>
                        b.id === babId
                          ? {
                              ...b,
                              tps: b.tps.map((t) => (t.id === tpId ? { ...t, deskripsi } : t)),
                            }
                          : b
                      ),
                    }
                  : s
              ),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const setUhCount = useCallback(
    (classId, subjectKode, count) => {
      const target = Math.min(12, Math.max(0, parseInt(count || '0', 10) || 0));
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        const nextSubjects = clsCfg.subjects.map((s) => {
          if (s.kode !== subjectKode) return s;
          const cur = [...(s.ulanganHarian || [])];
          const firstBab = s.babs?.[0];
          if (cur.length < target) {
            for (let i = cur.length + 1; i <= target; i++) {
              const matchBab = s.babs?.[i - 1] || firstBab;
              cur.push({
                id: `uh${i}`,
                nama: `Ulangan Harian ${i}`,
                mode: 'bab',
                babId: matchBab?.id || '',
                tpIds: (matchBab?.tps || []).map((t) => t.id),
              });
            }
          } else if (cur.length > target) {
            cur.length = target;
          }
          return { ...s, ulanganHarian: cur };
        });
        return {
          ...store,
          classConfigs: { ...store.classConfigs, [classId]: { ...clsCfg, subjects: nextSubjects } },
        };
      });
    },
    [mutatePeriodStore]
  );

  const updateUhConfig = useCallback(
    (classId, subjectKode, uhId, patch) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) => {
                if (s.kode !== subjectKode) return s;
                return {
                  ...s,
                  ulanganHarian: (s.ulanganHarian || []).map((uh) => {
                    if (uh.id !== uhId) return uh;
                    const updated = { ...uh, ...patch };
                    // If switched to mode='bab' or changed babId, auto-select all TPs of that Bab
                    if (patch.babId && updated.mode === 'bab') {
                      const babObj = s.babs.find((b) => b.id === patch.babId);
                      updated.tpIds = (babObj?.tps || []).map((t) => t.id);
                    }
                    return updated;
                  }),
                };
              }),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const toggleTpInUh = useCallback(
    (classId, subjectKode, uhId, tpId) => {
      mutatePeriodStore((store) => {
        const clsCfg = store.classConfigs?.[classId] || { subjects: [] };
        return {
          ...store,
          classConfigs: {
            ...store.classConfigs,
            [classId]: {
              ...clsCfg,
              subjects: clsCfg.subjects.map((s) =>
                s.kode === subjectKode
                  ? {
                      ...s,
                      ulanganHarian: (s.ulanganHarian || []).map((uh) => {
                        if (uh.id !== uhId) return uh;
                        const exists = (uh.tpIds || []).includes(tpId);
                        return {
                          ...uh,
                          tpIds: exists
                            ? uh.tpIds.filter((id) => id !== tpId)
                            : [...(uh.tpIds || []), tpId],
                        };
                      }),
                    }
                  : s
              ),
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const copySubjectStructureToClasses = useCallback(
    (sourceClassId, targetClassIds, subjectKode) => {
      mutatePeriodStore((store) => {
        const sourceSubj = store.classConfigs?.[sourceClassId]?.subjects?.find(
          (s) => s.kode === subjectKode
        );
        if (!sourceSubj) return store;
        const nextConfigs = { ...store.classConfigs };
        targetClassIds.forEach((cid) => {
          if (cid === sourceClassId) return;
          const clsCfg = nextConfigs[cid] || { subjects: [] };
          const hasSubj = clsCfg.subjects.some((s) => s.kode === subjectKode);
          nextConfigs[cid] = {
            ...clsCfg,
            subjects: hasSubj
              ? clsCfg.subjects.map((s) =>
                  s.kode === subjectKode
                    ? {
                        ...s,
                        babs: structuredClone(sourceSubj.babs),
                        ulanganHarian: structuredClone(sourceSubj.ulanganHarian),
                      }
                    : s
                )
              : [...clsCfg.subjects, structuredClone(sourceSubj)],
          };
        });
        return { ...store, classConfigs: nextConfigs };
      });
      addToast(`Struktur BAB, TP & UH ${subjectKode} disalin ke ${targetClassIds.length} kelas.`, 'success');
    },
    [mutatePeriodStore, addToast]
  );

  // --- Grade Inputs (TP, UH, STS, SAS) ---
  const updateGradeValue = useCallback(
    (studentId, subjectKode, kind, keyOrNull, value) => {
      const parsed = value === '' || value === null || value === undefined ? null : Number(value);
      const safeVal =
        parsed !== null && Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : null;

      mutatePeriodStore((store) => {
        const stGrades = store.grades?.[studentId] || {};
        const subjGrade = stGrades[subjectKode] || {
          tpScores: {},
          tpFormatifScores: {},
          tpSumatifScores: {},
          uhScores: {},
          sts: null,
          sas: null,
        };
        let nextSubj = { ...subjGrade };
        if (kind === 'tp_fmt') {
          nextSubj.tpFormatifScores = { ...(subjGrade.tpFormatifScores || {}), [keyOrNull]: safeVal };
        } else if (kind === 'tp_sum') {
          nextSubj.tpSumatifScores = { ...(subjGrade.tpSumatifScores || {}), [keyOrNull]: safeVal };
        } else if (kind === 'tp') {
          nextSubj.tpScores = { ...(subjGrade.tpScores || {}), [keyOrNull]: safeVal };
        } else if (kind === 'uh') {
          nextSubj.uhScores = { ...(subjGrade.uhScores || {}), [keyOrNull]: safeVal };
        } else if (kind === 'sts' || kind === 'sas') {
          nextSubj[kind] = safeVal;
        }
        return {
          ...store,
          grades: {
            ...store.grades,
            [studentId]: { ...stGrades, [subjectKode]: nextSubj },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const bulkImportMapelGrades = useCallback(
    (subjectKode, updates) => {
      if (!updates || updates.length === 0) return;
      mutatePeriodStore((store) => {
        const nextGrades = { ...(store.grades || {}) };
        updates.forEach(({ studentId, tpScores, tpFormatifScores, tpSumatifScores, uhScores, sts, sas }) => {
          const stGrades = nextGrades[studentId] || {};
          const curSubj = stGrades[subjectKode] || {
            tpScores: {},
            tpFormatifScores: {},
            tpSumatifScores: {},
            uhScores: {},
            sts: null,
            sas: null,
          };
          nextGrades[studentId] = {
            ...stGrades,
            [subjectKode]: {
              tpScores: { ...(curSubj.tpScores || {}), ...(tpScores || {}) },
              tpFormatifScores: {
                ...(curSubj.tpFormatifScores || {}),
                ...(tpFormatifScores || {}),
              },
              tpSumatifScores: {
                ...(curSubj.tpSumatifScores || {}),
                ...(tpSumatifScores || {}),
              },
              uhScores: { ...(curSubj.uhScores || {}), ...(uhScores || {}) },
              sts: sts !== undefined ? sts : curSubj.sts,
              sas: sas !== undefined ? sas : curSubj.sas,
            },
          };
        });
        return { ...store, grades: nextGrades };
      });
      addToast(`Berhasil mengimpor nilai ${subjectKode} untuk ${updates.length} siswa!`, 'success');
    },
    [mutatePeriodStore, addToast]
  );

  // --- Absensi ---
  const updateAbsensi = useCallback(
    (studentId, month, field, value) => {
      const n = Math.max(0, parseInt(value || '0', 10) || 0);
      mutatePeriodStore((store) => {
        const stAbs = store.absensi?.[studentId] || createEmptyAbsensi();
        return {
          ...store,
          absensi: {
            ...store.absensi,
            [studentId]: {
              ...stAbs,
              [month]: { ...(stAbs[month] || { s: 0, i: 0, a: 0 }), [field]: n },
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const bulkImportAbsensi = useCallback(
    (updates) => {
      if (!updates || updates.length === 0) return;
      mutatePeriodStore((store) => {
        const nextAbs = { ...(store.absensi || {}) };
        updates.forEach(({ studentId, monthsPatch }) => {
          const cur = nextAbs[studentId] || createEmptyAbsensi();
          const merged = { ...cur };
          Object.entries(monthsPatch || {}).forEach(([m, fields]) => {
            merged[m] = { ...(merged[m] || { s: 0, i: 0, a: 0 }), ...fields };
          });
          nextAbs[studentId] = merged;
        });
        return { ...store, absensi: nextAbs };
      });
      addToast(`Kehadiran berhasil diimpor untuk ${updates.length} siswa.`, 'success');
    },
    [mutatePeriodStore, addToast]
  );

  // --- Assessment TP Mapping & Anabut (/anabut) ---
  const updateAssessmentTpMapping = useCallback(
    (classId, subjectKode, kind, tpIds) => {
      const mapKey = `${classId}__${subjectKode}`;
      mutatePeriodStore((store) => {
        const prevMap = store.assessmentTpMappings?.[mapKey] || {};
        return {
          ...store,
          assessmentTpMappings: {
            ...(store.assessmentTpMappings || {}),
            [mapKey]: { ...prevMap, [kind]: tpIds },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const saveAnabutSession = useCallback(
    (sessionKey, sessionData) => {
      mutatePeriodStore((store) => ({
        ...store,
        anabut: {
          ...(store.anabut || {}),
          [sessionKey]: sessionData,
        },
      }));
    },
    [mutatePeriodStore]
  );

  const syncAnabutToRapor = useCallback(
    ({ classId, subjectKode, kind, targetTpField = 'tp_sum', studentResults = {}, selectedTpIds = [] }) => {
      mutatePeriodStore((store) => {
        const nextGrades = { ...(store.grades || {}) };

        Object.entries(studentResults).forEach(([studentId, res]) => {
          const stGrades = nextGrades[studentId] || {};
          const curSubj = stGrades[subjectKode] || {
            tpScores: {},
            tpFormatifScores: {},
            tpSumatifScores: {},
            uhScores: {},
            sts: null,
            sas: null,
          };

          if (kind === 'UH') {
            const tpPatch = {};
            selectedTpIds.forEach((tpId) => {
              const tpVal = res?.perTp?.[tpId]?.finalScore;
              if (tpVal !== null && tpVal !== undefined) {
                tpPatch[tpId] = tpVal;
              }
            });
            if (Object.keys(tpPatch).length > 0) {
              nextGrades[studentId] = {
                ...stGrades,
                [subjectKode]: {
                  ...curSubj,
                  tpSumatifScores:
                    targetTpField === 'tp_sum'
                      ? { ...(curSubj.tpSumatifScores || {}), ...tpPatch }
                      : curSubj.tpSumatifScores,
                  tpFormatifScores:
                    targetTpField === 'tp_fmt'
                      ? { ...(curSubj.tpFormatifScores || {}), ...tpPatch }
                      : curSubj.tpFormatifScores,
                },
              };
            }
          } else if (kind === 'STS' || kind === 'SAS') {
            const val = res?.finalTotalScore;
            if (val !== null && val !== undefined) {
              nextGrades[studentId] = {
                ...stGrades,
                [subjectKode]: {
                  ...curSubj,
                  [kind === 'STS' ? 'sts' : 'sas']: val,
                },
              };
            }
          }
        });

        const mapKey = `${classId}__${subjectKode}`;
        const prevMap = store.assessmentTpMappings?.[mapKey] || {};

        return {
          ...store,
          grades: nextGrades,
          assessmentTpMappings: {
            ...(store.assessmentTpMappings || {}),
            [mapKey]: { ...prevMap, [kind]: selectedTpIds },
          },
        };
      });

      addToast(
        kind === 'UH'
          ? `Nilai akhir per TP (${selectedTpIds.length} TP) dari Anabut UH disinkronkan ke Rapor ${subjectKode} (${classId})!`
          : `Nilai ${kind} dari Anabut berhasil disinkronkan ke Rapor ${subjectKode} (${classId})!`,
        'success'
      );
    },
    [mutatePeriodStore, addToast]
  );

  // --- Ekskul & Superadmin Pembina Mapping ---
  const updateEkskul = useCallback(
    (studentId, periode, ekskulId, patch) => {
      mutatePeriodStore((store) => {
        const stEks = store.ekskulData?.[studentId] || { STS: {}, SAS: {} };
        const pEks = stEks[periode] || {};
        const cur = pEks[ekskulId] || {
          aktif: false,
          s: 0,
          i: 0,
          a: 0,
          totalPertemuan: 12,
          nilai: {},
        };
        return {
          ...store,
          ekskulData: {
            ...store.ekskulData,
            [studentId]: {
              ...stEks,
              [periode]: {
                ...pEks,
                [ekskulId]: {
                  ...cur,
                  ...patch,
                  nilai: patch.nilai ? { ...(cur.nilai || {}), ...patch.nilai } : cur.nilai,
                },
              },
            },
          },
        };
      });
    },
    [mutatePeriodStore]
  );

  const addEkskulItem = useCallback(
    (nama, pembinaNames = []) => {
      const clean = nama.trim();
      if (!clean) return;
      const id = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      setData((prev) => {
        if (prev.ekskulList.some((e) => e.id === id)) {
          addToast('Ekstrakurikuler sudah ada.', 'error');
          return prev;
        }
        addToast(`Ekstrakurikuler ${clean} ditambahkan.`, 'success');
        return {
          ...prev,
          ekskulList: [...prev.ekskulList, { id, nama: clean, pembinaNames }],
        };
      });
    },
    [addToast]
  );

  const updateEkskulMeta = useCallback((ekskulId, patch) => {
    setData((prev) => ({
      ...prev,
      ekskulList: prev.ekskulList.map((e) => (e.id === ekskulId ? { ...e, ...patch } : e)),
    }));
  }, []);

  const deleteEkskulItem = useCallback(
    (id) => {
      setData((prev) => ({
        ...prev,
        ekskulList: prev.ekskulList.filter((e) => e.id !== id),
      }));
      addToast('Ekstrakurikuler dihapus.', 'info');
    },
    [addToast]
  );

  // --- Profil Lulusan & Catatan Walas ---
  const updateProfilNilai = useCallback(
    (studentId, dimensiId, score) => {
      mutatePeriodStore((store) => ({
        ...store,
        profilNilai: {
          ...store.profilNilai,
          [studentId]: { ...(store.profilNilai?.[studentId] || {}), [dimensiId]: Number(score) },
        },
      }));
    },
    [mutatePeriodStore]
  );

  const updateProfilRubrik = useCallback((dimensiId, patch) => {
    setData((prev) => ({
      ...prev,
      profilRubrik: prev.profilRubrik.map((d) => (d.id === dimensiId ? { ...d, ...patch } : d)),
    }));
  }, []);

  const addProfilDimensi = useCallback(
    ({ dimensi, aspek }) => {
      const cleanDim = dimensi.trim();
      if (!cleanDim) return;
      const id = `dim-${Date.now()}`;
      setData((prev) => ({
        ...prev,
        profilRubrik: [
          ...prev.profilRubrik,
          {
            id,
            dimensi: cleanDim,
            aspek: aspek.trim() || `Menunjukkan pembiasaan positif pada aspek ${cleanDim}.`,
            rubrik: {
              '4': { label: 'Sangat Baik', deskripsi: `Selalu menunjukkan sikap sangat baik dalam ${cleanDim}.` },
              '3': { label: 'Baik', deskripsi: `Menunjukkan sikap baik secara rutin dalam ${cleanDim}.` },
              '2': { label: 'Cukup', deskripsi: `Mulai menunjukkan perkembangan dalam ${cleanDim} namun perlu pembiasaan.` },
              '1': { label: 'Kurang', deskripsi: `Memerlukan bimbingan intensif dalam ${cleanDim}.` },
            },
          },
        ],
      }));
      addToast(`Dimensi "${cleanDim}" ditambahkan.`, 'success');
    },
    [addToast]
  );

  const deleteProfilDimensi = useCallback(
    (dimensiId) => {
      setData((prev) => {
        if (prev.profilRubrik.length <= 1) {
          addToast('Minimal harus ada 1 dimensi profil lulusan.', 'error');
          return prev;
        }
        return {
          ...prev,
          profilRubrik: prev.profilRubrik.filter((d) => d.id !== dimensiId),
        };
      });
      addToast('Dimensi profil lulusan dihapus.', 'info');
    },
    [addToast]
  );

  const bulkImportEkskul = useCallback(
    (subPeriode, ekskulId, updates) => {
      if (!updates || updates.length === 0) return;
      mutatePeriodStore((store) => {
        const nextEks = { ...(store.ekskulData || {}) };
        updates.forEach(({ studentId, patch }) => {
          const stEks = nextEks[studentId] || { STS: {}, SAS: {} };
          const pEks = stEks[subPeriode] || {};
          nextEks[studentId] = {
            ...stEks,
            [subPeriode]: { ...pEks, [ekskulId]: patch },
          };
        });
        return { ...store, ekskulData: nextEks };
      });
      addToast(`Nilai ekstrakurikuler diimpor untuk ${updates.length} siswa.`, 'success');
    },
    [mutatePeriodStore, addToast]
  );

  const bulkImportProfil = useCallback(
    (updates) => {
      if (!updates || updates.length === 0) return;
      mutatePeriodStore((store) => {
        const nextProf = { ...(store.profilNilai || {}) };
        updates.forEach(({ studentId, scores }) => {
          nextProf[studentId] = { ...(nextProf[studentId] || {}), ...scores };
        });
        return { ...store, profilNilai: nextProf };
      });
      addToast(`Profil lulusan diimpor untuk ${updates.length} siswa.`, 'success');
    },
    [mutatePeriodStore, addToast]
  );

  const updateCatatanOverride = useCallback(
    (studentId, periode, text) => {
      mutatePeriodStore((store) => ({
        ...store,
        catatanWalasOverride: {
          ...store.catatanWalasOverride,
          [studentId]: { ...(store.catatanWalasOverride?.[studentId] || {}), [periode]: text },
        },
      }));
    },
    [mutatePeriodStore]
  );

  // --- Digital ACC & Barcode/QR Verification (Wali Kelas & Kepala Sekolah) ---
  const createSignToken = (prefix, studentId, subPeriode) => {
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    const stShort = String(studentId).replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
    return `${prefix}-${stShort}-${subPeriode}-${rand}`;
  };

  const approveRaporWali = useCallback(
    (studentId, subPeriode = activeSubPeriode) => {
      const student = data.students.find((s) => s.id === studentId);
      const cls = data.classes.find((c) => c.id === student?.classId);
      const waliUser = data.users.find((u) => u.id === cls?.waliKelasId);
      const signerName =
        activeUser?.role === 'wali_kelas'
          ? activeUser.nama
          : waliUser?.nama || 'Wali Kelas';

      const key = `${studentId}__${subPeriode}`;
      mutatePeriodStore((store) => {
        const cur = store.approvals?.[key] || {};
        return {
          ...store,
          approvals: {
            ...(store.approvals || {}),
            [key]: {
              ...cur,
              wali: {
                approved: true,
                approvedAt: new Date().toISOString(),
                approvedBy: signerName,
                token: createSignToken('WK', studentId, subPeriode),
              },
            },
          },
        };
      });
      addToast(`Rapor ${student?.nama || ''} di-ACC oleh Wali Kelas.`, 'success');
    },
    [activeSubPeriode, data.students, data.classes, data.users, activeUser, mutatePeriodStore, addToast]
  );

  const revokeRaporWali = useCallback(
    (studentId, subPeriode = activeSubPeriode) => {
      const key = `${studentId}__${subPeriode}`;
      mutatePeriodStore((store) => {
        const cur = store.approvals?.[key] || {};
        if (cur.kepsek?.approved) {
          addToast('Tidak dapat membatalkan ACC Wali karena Kepala Sekolah sudah ACC.', 'error');
          return store;
        }
        return {
          ...store,
          approvals: {
            ...(store.approvals || {}),
            [key]: { ...cur, wali: null },
          },
        };
      });
      addToast('ACC Wali Kelas dibatalkan.', 'info');
    },
    [activeSubPeriode, mutatePeriodStore, addToast]
  );

  const approveAllClassWali = useCallback(
    (classId, subPeriode = activeSubPeriode) => {
      const cls = data.classes.find((c) => c.id === classId);
      const waliUser = data.users.find((u) => u.id === cls?.waliKelasId);
      const signerName =
        activeUser?.role === 'wali_kelas' ? activeUser.nama : waliUser?.nama || 'Wali Kelas';
      const classStudents = data.students.filter((s) => s.classId === classId);
      if (classStudents.length === 0) return;

      mutatePeriodStore((store) => {
        const nextApprovals = { ...(store.approvals || {}) };
        const now = new Date().toISOString();
        classStudents.forEach((st) => {
          const key = `${st.id}__${subPeriode}`;
          const cur = nextApprovals[key] || {};
          if (!cur.wali?.approved) {
            nextApprovals[key] = {
              ...cur,
              wali: {
                approved: true,
                approvedAt: now,
                approvedBy: signerName,
                token: createSignToken('WK', st.id, subPeriode),
              },
            };
          }
        });
        return { ...store, approvals: nextApprovals };
      });
      addToast(`Seluruh siswa ${classId} (${classStudents.length} siswa) berhasil di-ACC Wali Kelas.`, 'success');
    },
    [activeSubPeriode, data.classes, data.users, data.students, activeUser, mutatePeriodStore, addToast]
  );

  const approveRaporKepsek = useCallback(
    (studentId, subPeriode = activeSubPeriode) => {
      const student = data.students.find((s) => s.id === studentId);
      const key = `${studentId}__${subPeriode}`;
      const existingWali = currentPeriodStore.approvals?.[key]?.wali;
      if (!existingWali?.approved) {
        addToast('Wali Kelas harus ACC terlebih dahulu sebelum Kepala Sekolah menandatangani.', 'error');
        return;
      }
      const kepsekUser = data.users.find((u) => u.role === 'kepala_sekolah');
      const signerName =
        activeUser?.role === 'kepala_sekolah'
          ? activeUser.nama
          : data.school?.kepalaSekolah || kepsekUser?.nama || 'Kepala Sekolah';

      mutatePeriodStore((store) => {
        const cur = store.approvals?.[key] || {};
        return {
          ...store,
          approvals: {
            ...(store.approvals || {}),
            [key]: {
              ...cur,
              kepsek: {
                approved: true,
                approvedAt: new Date().toISOString(),
                approvedBy: signerName,
                token: createSignToken('KS', studentId, subPeriode),
              },
            },
          },
        };
      });
      addToast(`Rapor ${student?.nama || ''} disahkan (ACC) oleh Kepala Sekolah.`, 'success');
    },
    [
      activeSubPeriode,
      data.students,
      data.users,
      data.school?.kepalaSekolah,
      activeUser,
      currentPeriodStore.approvals,
      mutatePeriodStore,
      addToast,
    ]
  );

  const revokeRaporKepsek = useCallback(
    (studentId, subPeriode = activeSubPeriode) => {
      const key = `${studentId}__${subPeriode}`;
      mutatePeriodStore((store) => {
        const cur = store.approvals?.[key] || {};
        return {
          ...store,
          approvals: {
            ...(store.approvals || {}),
            [key]: { ...cur, kepsek: null },
          },
        };
      });
      addToast('ACC Kepala Sekolah dibatalkan.', 'info');
    },
    [activeSubPeriode, mutatePeriodStore, addToast]
  );

  const approveAllClassKepsek = useCallback(
    (classId, subPeriode = activeSubPeriode) => {
      const kepsekUser = data.users.find((u) => u.role === 'kepala_sekolah');
      const signerName =
        activeUser?.role === 'kepala_sekolah'
          ? activeUser.nama
          : data.school?.kepalaSekolah || kepsekUser?.nama || 'Kepala Sekolah';
      const classStudents = data.students.filter((s) => s.classId === classId);

      let approvedCount = 0;
      mutatePeriodStore((store) => {
        const nextApprovals = { ...(store.approvals || {}) };
        const now = new Date().toISOString();
        classStudents.forEach((st) => {
          const key = `${st.id}__${subPeriode}`;
          const cur = nextApprovals[key] || {};
          if (cur.wali?.approved && !cur.kepsek?.approved) {
            approvedCount += 1;
            nextApprovals[key] = {
              ...cur,
              kepsek: {
                approved: true,
                approvedAt: now,
                approvedBy: signerName,
                token: createSignToken('KS', st.id, subPeriode),
              },
            };
          }
        });
        return { ...store, approvals: nextApprovals };
      });
      if (approvedCount === 0) {
        addToast('Belum ada siswa di kelas ini yang menunggu ACC Kepala Sekolah (pastikan Wali Kelas sudah ACC).', 'info');
      } else {
        addToast(`${approvedCount} rapor siswa di ${classId} resmi di-ACC Kepala Sekolah.`, 'success');
      }
    },
    [activeSubPeriode, data.users, data.school?.kepalaSekolah, data.students, activeUser, mutatePeriodStore, addToast]
  );

  // --- Backup & Cloud Sync ---
  const resetToSeedData = useCallback(() => {
    const fresh = structuredClone(seedData);
    skipDirtyRef.current = true;
    setData(fresh);
    setHasUnsavedChanges(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    addToast('Data direset ke database awal kosong siap live.', 'info');
  }, [addToast]);

  const importFullData = useCallback(
    (json) => {
      if (!json || !Array.isArray(json.students) || !json.periodData) {
        addToast('Format file JSON tidak valid.', 'error');
        return false;
      }
      setData(json);
      addToast('Data berhasil diimpor dan diterapkan.', 'success');
      return true;
    },
    [addToast]
  );

  const syncPullFromCloud = useCallback(
    async ({ silent = false } = {}) => {
      if (!gasUrl) return null;
      setSyncStatus('syncing');
      try {
        const cloudData = await pullDataFromSheets(gasUrl, gasSecret);
        if (cloudData && Array.isArray(cloudData.students)) {
          skipDirtyRef.current = true;
          setData(cloudData);
          if (cloudData.school?.adminPasscode) {
            setAdminPasscodeState(cloudData.school.adminPasscode);
          }
          setActiveClassId((prev) => {
            const hasPrev = (cloudData.classes || []).some((c) => c.id === prev);
            return hasPrev ? prev : cloudData.classes?.[0]?.id || '';
          });
          setSelectedStudentId((prev) => {
            const hasPrev = (cloudData.students || []).some((s) => s.id === prev);
            return hasPrev ? prev : cloudData.students?.[0]?.id || '';
          });
          setHasUnsavedChanges(false);
          setLastSyncedAt(new Date().toLocaleTimeString('id-ID'));
          setSyncStatus('synced');
          if (!silent) addToast('Data terbaru berhasil ditarik dari Google Sheets.', 'success');
          return cloudData;
        }
        setSyncStatus('synced');
        return null;
      } catch (err) {
        setSyncStatus('error');
        if (!silent) addToast(err.message, 'error');
        return null;
      }
    },
    [gasUrl, gasSecret, addToast]
  );

  const syncPushToCloud = useCallback(
    async (options) => {
      const isSilent = Boolean(options && options.silent === true);
      if (!gasUrl) {
        if (!isSilent) addToast('VITE_GAS_URL belum dikonfigurasi di Cloudflare atau src/config/cloudConfig.js.', 'error');
        return null;
      }
      if (isPushingRef.current) return null;
      isPushingRef.current = true;
      setSyncStatus('syncing');
      try {
        const res = await pushDataToSheets(gasUrl, data, gasSecret, { isAutoSave: isSilent });
        setLastSyncedAt(new Date().toLocaleTimeString('id-ID'));
        setSyncStatus('synced');
        setHasUnsavedChanges(false);
        if (!isSilent) {
          addToast('Semua data & pengaturan berhasil disimpan ke Google Sheets!', 'success');
        }
        return res;
      } catch (err) {
        setSyncStatus('error');
        if (!isSilent) addToast(err.message, 'error');
        return null;
      } finally {
        isPushingRef.current = false;
      }
    },
    [gasUrl, gasSecret, data, addToast]
  );

  // Tarik database otomatis saat aplikasi dibuka di browser manapun jika VITE_GAS_URL aktif
  useEffect(() => {
    if (!gasUrl) {
      setIsCloudBooting(false);
      return;
    }
    let cancelled = false;
    syncPullFromCloud({ silent: true }).finally(() => {
      if (!cancelled) setIsCloudBooting(false);
    });
    return () => {
      cancelled = true;
    };
  }, [gasUrl, syncPullFromCloud]);

  // Simpan referensi state terbaru agar timer interval 30 detik & auto-flush saat tutup tab bekerja akurat
  autoSaveTimerRef.current = {
    gasUrl,
    gasSecret,
    data,
    autoSaveEnabled,
    hasUnsavedChanges,
    syncPushToCloud,
  };

  useEffect(() => {
    if (!gasUrl) return undefined;
    const timer = setInterval(() => {
      const cur = autoSaveTimerRef.current;
      if (cur.gasUrl && cur.autoSaveEnabled && cur.hasUnsavedChanges && !isPushingRef.current) {
        cur.syncPushToCloud({ silent: true });
      }
    }, 30000);

    const onVisibilityHide = () => {
      if (document.visibilityState !== 'hidden') return;
      const cur = autoSaveTimerRef.current;
      if (cur.gasUrl && cur.autoSaveEnabled && cur.hasUnsavedChanges && !isPushingRef.current) {
        pushDataToSheets(cur.gasUrl, cur.data, cur.gasSecret, {
          isAutoSave: true,
          keepalive: true,
        }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibilityHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityHide);
    };
  }, [gasUrl]);

  const saveRaporToDrive = useCallback(
    async ({ fileName, htmlContent, studentName, nis, periode }) => {
      setSyncStatus('syncing');
      try {
        const res = await archiveRaporPdfToDrive(
          gasUrl,
          {
            fileName,
            htmlContent,
            studentName,
            nis,
            periode,
            kelas: activeClassId,
            tahunAkademik: effectiveAcademic.tahunAkademik,
          },
          gasSecret
        );
        setSyncStatus('synced');
        addToast(`Rapor ${studentName} berhasil diarsipkan ke Google Drive!`, 'success');
        return res;
      } catch (err) {
        setSyncStatus('error');
        addToast(err.message, 'error');
        throw err;
      }
    },
    [gasUrl, gasSecret, activeClassId, effectiveAcademic.tahunAkademik, addToast]
  );

  const value = {
    data,
    gasUrl,
    gasSecret,
    hasCloudBackend: HAS_CLOUD_BACKEND,
    isCloudBooting,
    baseUser,
    activeUser,
    isAuthenticated,
    isBypassing,
    isSuperadminBase,
    bypassSession,
    routePath,
    routeSearch,
    navigateRoute,
    adminPasscode,
    setAdminPasscode,
    loginAsUser,
    authenticateUserWithPassword,
    requestForgotPassword,
    confirmForgotPasswordReset,
    verifyTeacherPin,
    verifyStudentAccess,
    loginAsSuperadmin,
    logout,
    switchBaseRole,
    startBypass,
    exitBypass,
    activeClassId,
    setActiveClassId,
    selectedStudentId,
    setSelectedStudentId,
    effectiveAcademic,
    activePeriodKey,
    activeSubPeriode,
    setActiveSubPeriode,
    viewPeriodOverride,
    setViewPeriodOverride,
    currentPeriodStore,
    legerClassId,
    leger,
    schoolMonitoring,
    syncStatus,
    lastSyncedAt,
    toasts,
    addToast,
    dismissToast,
    updateSchool,
    updateThemeColors,
    updateLandingSettings,
    updateAcademicPeriod,
    updatePredikatRules,
    updateGovernanceLocks,
    applyDefaultBobotToAllSubjects,
    applyDefaultAnabutPointsToAllSessions,
    isBobotLockedForActiveUser,
    isAnabutLockedForActiveUser,
    addUser,
    updateUser,
    toggleUserStatus,
    deleteUser,
    resetUserPasswordManual,
    upsertParentAccountForStudent,
    bulkImportAccounts,
    assignWaliKelas,
    assignGuruMapel,
    addClass,
    bulkImportClasses,
    deleteClass,
    importDapodikStudents,
    addStudent,
    updateStudent,
    deleteStudent,
    toggleStudentStatus,
    promoteStudentsToNewYear,
    updateMasterSubjectGlobalBobot,
    updateClassSubjectConfig,
    addSubjectToClass,
    bulkImportClassSubjects,
    removeSubjectFromClass,
    setBabCount,
    setTpCountInBab,
    updateBabName,
    updateBabCapaian,
    updateTpDeskripsi,
    setUhCount,
    updateUhConfig,
    toggleTpInUh,
    copySubjectStructureToClasses,
    updateGradeValue,
    bulkImportMapelGrades,
    updateAbsensi,
    bulkImportAbsensi,
    updateAssessmentTpMapping,
    saveAnabutSession,
    syncAnabutToRapor,
    updateEkskul,
    bulkImportEkskul,
    addEkskulItem,
    updateEkskulMeta,
    deleteEkskulItem,
    updateProfilNilai,
    bulkImportProfil,
    updateProfilRubrik,
    addProfilDimensi,
    deleteProfilDimensi,
    updateCatatanOverride,
    approveRaporWali,
    revokeRaporWali,
    approveAllClassWali,
    approveRaporKepsek,
    revokeRaporKepsek,
    approveAllClassKepsek,
    resetToSeedData,
    importFullData,
    syncPullFromCloud,
    syncPushToCloud,
    saveRaporToDrive,
    autoSaveEnabled,
    setAutoSaveEnabled,
    hasUnsavedChanges,
  };

  return <RaporContext.Provider value={value}>{children}</RaporContext.Provider>;
}

export function useRapor() {
  const ctx = useContext(RaporContext);
  if (!ctx) throw new Error('useRapor must be used inside RaporProvider');
  return ctx;
}
