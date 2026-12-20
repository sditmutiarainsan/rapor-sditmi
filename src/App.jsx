import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { RaporProvider, useRapor } from './context/RaporContext';
import { applyThemeCssVars } from './utils/themeColors';
import { Sidebar, ALL_NAV_ITEMS } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { RoleSwitcherModal } from './components/layout/RoleSwitcherModal';
import { ToastContainer } from './components/ui/Toast';
import { LandingPortalPage } from './pages/LandingPortalPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { VerifyRaporPage } from './pages/VerifyRaporPage';
import { MonitoringPage } from './pages/MonitoringPage';
import { SuperadminMappingPage } from './pages/SuperadminMappingPage';
import { GuruMapelPage } from './pages/GuruMapelPage';
import { OrangTuaPage } from './pages/OrangTuaPage';
import { AnabutPage } from './pages/AnabutPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { GradesPage } from './pages/GradesPage';
import { LegerPage } from './pages/LegerPage';
import { AttendancePage } from './pages/AttendancePage';
import { ExtracurricularPage } from './pages/ExtracurricularPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportCardPage } from './pages/ReportCardPage';
import { SettingsPage } from './pages/SettingsPage';

function getDefaultTabForRole(role) {
  switch (role) {
    case 'superadmin':
      return 'monitoring';
    case 'kepala_sekolah':
      return 'monitoring';
    case 'wali_kelas':
      return 'dashboard';
    case 'guru_mapel':
      return 'guru_mapel_panel';
    case 'orang_tua':
      return 'orang_tua_portal';
    default:
      return 'dashboard';
  }
}

function AppShell() {
  const { data, activeUser, toasts, dismissToast } = useRapor();
  const role = activeUser?.role || 'superadmin';
  const [activeTab, setActiveTab] = useState(() => getDefaultTabForRole(role));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  // Sync browser favicon dynamically from Superadmin school settings
  useEffect(() => {
    const link = document.getElementById('app-favicon');
    if (link && (data.school?.faviconUrl || data.school?.logoUrl)) {
      link.setAttribute('href', data.school.faviconUrl || data.school.logoUrl);
    }
  }, [data.school?.faviconUrl, data.school?.logoUrl]);

  // Ensure activeTab is always allowed for the current role (or when bypassing)
  useEffect(() => {
    const allowed = ALL_NAV_ITEMS.filter((n) => n.roles.includes(role)).map((n) => n.id);
    if (role === 'superadmin') {
      allowed.push('mapping', 'pengaturan');
    }
    if (!allowed.includes(activeTab)) {
      setActiveTab(getDefaultTabForRole(role));
    }
  }, [role, activeTab]);

  const renderPage = () => {
    switch (activeTab) {
      case 'monitoring':
        return <MonitoringPage key="monitoring" onNavigate={setActiveTab} />;
      case 'mapping':
      case 'import_siswa':
      case 'import_akun':
      case 'pusat_template':
      case 'periode_kenaikan':
        return (
          <SuperadminMappingPage
            key="mapping"
            sectionTab={activeTab === 'mapping' ? 'import_siswa' : activeTab}
            onNavigate={setActiveTab}
          />
        );
      case 'guru_mapel_panel':
        return <GuruMapelPage key="guru_mapel_panel" />;
      case 'orang_tua_portal':
        return <OrangTuaPage key="orang_tua_portal" onNavigate={setActiveTab} />;
      case 'dashboard':
        return <DashboardPage key="dashboard" onNavigate={setActiveTab} />;
      case 'siswa':
        return <StudentsPage key="siswa" onNavigate={setActiveTab} />;
      case 'nilai':
        return <GradesPage key="nilai" />;
      case 'anabut':
        return <AnabutPage key="anabut" onNavigate={setActiveTab} />;
      case 'leger':
        return <LegerPage key="leger" onNavigate={setActiveTab} />;
      case 'absensi':
        return <AttendancePage key="absensi" />;
      case 'ekskul':
        return <ExtracurricularPage key="ekskul" />;
      case 'profil':
        return <ProfilePage key="profil" />;
      case 'rapor':
        return <ReportCardPage key="rapor" onNavigate={setActiveTab} />;
      case 'pengaturan':
      case 'pengaturan_tampilan':
      case 'pengaturan_penilaian':
        return (
          <SettingsPage
            key="pengaturan"
            sectionTab={activeTab === 'pengaturan' ? 'pengaturan_tampilan' : activeTab}
            onNavigate={setActiveTab}
          />
        );
      default:
        return <DashboardPage key="dashboard" onNavigate={setActiveTab} />;
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--theme-canvas)' }}
      className="min-h-screen flex text-[#111C18]"
    >
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenRoleModal={() => setRoleModalOpen(true)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          activeTab={activeTab}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenRoleModal={() => setRoleModalOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">{renderPage()}</AnimatePresence>
        </main>
      </div>

      <RoleSwitcherModal open={roleModalOpen} onClose={() => setRoleModalOpen(false)} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function MainRouter() {
  const { data, isAuthenticated, isSuperadminBase, isCloudBooting, routePath, toasts, dismissToast } = useRapor();
  const lowerPath = routePath.toLowerCase();

  useEffect(() => {
    applyThemeCssVars(data?.school?.themeColors);
  }, [data?.school?.themeColors]);

  if (isCloudBooting) {
    return (
      <div
        style={{ backgroundColor: 'var(--theme-canvas, #EFF4EE)' }}
        className="min-h-screen flex items-center justify-center p-6"
      >
        <div className="bg-white border border-[#DCE5D9] rounded-2xl px-6 py-5 shadow-card text-center space-y-2 max-w-sm">
          <div
            style={{ backgroundColor: 'var(--theme-sidebar, #14261C)' }}
            className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center text-white font-extrabold text-sm animate-pulse"
          >
            MI
          </div>
          <p className="text-sm font-extrabold text-[#111C18]">Memuat Database E-Rapor...</p>
          <p className="text-xs text-slate-500">Menghubungkan data sekolah dari Google Sheets.</p>
        </div>
      </div>
    );
  }

  // Public QR/Barcode verification route (must be reachable when scanning QR without login)
  if (lowerPath.startsWith('/verify')) {
    return (
      <>
        <VerifyRaporPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Integrated Item Analysis route (/anabut)
  if (lowerPath.startsWith('/anabut')) {
    return (
      <>
        <AnabutPage standalone />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const isAdminRoute = lowerPath.startsWith('/admin');

  if (isAdminRoute && (!isAuthenticated || !isSuperadminBase)) {
    return (
      <>
        <AdminLoginPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LandingPortalPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return <AppShell />;
}

export default function App() {
  return (
    <RaporProvider>
      <MainRouter />
    </RaporProvider>
  );
}
