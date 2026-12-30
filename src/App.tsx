import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  FileText,
  Archive,
  Mail,
  Users,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  Lock,
  FileSpreadsheet,
  Printer,
  FilePlus2,
  BookOpen,
  ExternalLink,
  Layers,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isCoordinatorEmail,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  MonthlyReport,
  MprSections,
  ReminderConfig,
  ReminderLog,
  Scientist,
} from './types/mpr';
import {
  buildSafeSlugId,
  computeSummaryMetrics,
  createEmptySections,
  formatPeriodKey,
  formatPeriodLabel,
  todayIsoDate,
} from './lib/mprHelpers';
import { exportReportsToExcel } from './lib/exporters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { MprFormView } from './components/MprFormView';
import { ArchiveView } from './components/ArchiveView';
import { RemindersView } from './components/RemindersView';
import { ScientistsView } from './components/ScientistsView';
import { ReportPrintPreview } from './components/ReportPrintPreview';
import { ReportFormatView } from './components/ReportFormatView';
import { ConsolidatedReportView } from './components/ConsolidatedReportView';

type PublicView = 'submit' | 'format' | 'admin';
type AdminTab = 'dashboard' | 'consolidated' | 'archive' | 'reminders' | 'scientists' | 'form';

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return hash === '#admin' || path === '/admin' || params.has('admin');
}

function clearAdminFromUrl(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  params.delete('admin');
  const qs = params.toString();
  const path =
    window.location.pathname.toLowerCase().replace(/\/+$/, '') === '/admin'
      ? '/'
      : window.location.pathname;
  const nextUrl = `${path}${qs ? `?${qs}` : ''}`;
  window.history.replaceState(null, '', nextUrl);
}

function MainPortal() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Simple top-level window navigation (no Google login required to submit or view format!)
  // Admin sign-in is hidden from public navigation and accessed directly via #admin, ?admin, or /admin.
  const [publicView, setPublicView] = useState<PublicView>(() =>
    isAdminUrl() ? 'admin' : 'submit'
  );
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);

  const availableYears = useMemo(() => {
    const base = now.getFullYear();
    const set = new Set<number>([base - 2, base - 1, base, base + 1, 2026]);
    return Array.from(set).sort((a, b) => b - a);
  }, [now]);

  // Admin-only Firestore collections
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [scientists, setScientists] = useState<Scientist[]>([]);
  const [reminderConfig, setReminderConfig] = useState<ReminderConfig | null>(null);
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Direct Report Form State
  const [formScientistName, setFormScientistName] = useState('');
  const [formScientistEmail, setFormScientistEmail] = useState('');
  const [formDiscipline, setFormDiscipline] = useState('');
  const [formSubmissionDate, setFormSubmissionDate] = useState(todayIsoDate());
  const [formSections, setFormSections] = useState<MprSections>(() => createEmptySections());
  const [savingForm, setSavingForm] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<MonthlyReport | null>(null);

  // Preview / Review modal
  const [previewReport, setPreviewReport] = useState<MonthlyReport | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isAdmin = isCoordinatorEmail(user?.email, user?.emailVerified);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    const onUrlChange = () => {
      if (isAdminUrl()) {
        setPublicView('admin');
      }
    };
    window.addEventListener('hashchange', onUrlChange);
    window.addEventListener('popstate', onUrlChange);
    return () => {
      unsub();
      window.removeEventListener('hashchange', onUrlChange);
      window.removeEventListener('popstate', onUrlChange);
    };
  }, []);

  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const repSnap = await getDocs(query(collection(db, 'reports'), limit(500)));
      setReports(
        repSnap.docs.map((d) => ({
          ...(d.data() as Omit<MonthlyReport, 'id'>),
          id: d.id,
        }))
      );

      const sciSnap = await getDocs(query(collection(db, 'scientists'), limit(150)));
      setScientists(
        sciSnap.docs.map((d) => ({
          ...(d.data() as Omit<Scientist, 'id'>),
          id: d.id,
        }))
      );

      const cfgSnap = await getDoc(doc(db, 'reminderConfigs', 'default'));
      if (cfgSnap.exists()) {
        setReminderConfig(cfgSnap.data() as ReminderConfig);
      }

      const logSnap = await getDocs(query(collection(db, 'reminderLogs'), limit(100)));
      setReminderLogs(
        logSnap.docs.map((d) => ({
          ...(d.data() as Omit<ReminderLog, 'id'>),
          id: d.id,
        }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'reports');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      loadAdminData();
    } else {
      setReports([]);
      setScientists([]);
      setReminderLogs([]);
      setReminderConfig(null);
    }
  }, [authReady, user, isAdmin, loadAdminData]);

  const handleAdminSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setPublicView('admin');
      setAdminTab('dashboard');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    clearAdminFromUrl();
    setPublicView('submit');
  };

  const resetForm = () => {
    setFormScientistName('');
    setFormScientistEmail('');
    setFormDiscipline('');
    setFormSubmissionDate(todayIsoDate());
    setFormSections(createEmptySections());
    setSubmittedReceipt(null);
  };

  const submitPublicReport = async () => {
    const nameTrim = formScientistName.trim();
    const discTrim = formDiscipline.trim();
    const emailTrim = formScientistEmail.trim().toLowerCase();

    if (nameTrim.length < 2) {
      showToast('err', 'Please enter your full name.');
      return;
    }
    if (discTrim.length < 2) {
      showToast('err', 'Please select your domain / discipline.');
      return;
    }
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      showToast('err', 'Please enter a valid email address or leave email blank.');
      return;
    }

    setSavingForm(true);
    const periodKey = formatPeriodKey(selectedYear, selectedMonth);
    const periodLabel = formatPeriodLabel(selectedYear, selectedMonth);
    const reportId = buildSafeSlugId(`mpr_${selectedYear}_${String(selectedMonth).padStart(2, '0')}`);
    const summaryMetrics = computeSummaryMetrics(formSections);
    const submittedIso = new Date().toISOString();

    const payload = {
      ownerId: user?.uid || 'public_scientist',
      ownerEmail: emailTrim,
      scientistName: nameTrim.slice(0, 120),
      discipline: discTrim.slice(0, 100),
      year: selectedYear,
      month: selectedMonth,
      periodKey,
      periodLabel,
      submissionDate: formSubmissionDate || todayIsoDate(),
      status: 'submitted' as const,
      summaryMetrics,
      sections: formSections,
      submittedAt: submittedIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'reports', reportId), payload);
      const receipt: MonthlyReport = {
        ...payload,
        id: reportId,
      };
      setSubmittedReceipt(receipt);
      if (isAdmin) {
        await loadAdminData();
      }
      showToast('ok', `Monthly Progress Report saved for ${periodLabel}.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    } finally {
      setSavingForm(false);
    }
  };

  const handleReviewAction = async (
    reportId: string,
    status: 'reviewed' | 'returned',
    remark: string
  ) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'reports', reportId), {
        status,
        adminRemark: remark.slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
      await loadAdminData();
      showToast(
        'ok',
        status === 'reviewed' ? 'Report marked as reviewed.' : 'Report returned for revision.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  };

  const handleDeleteReport = async (rep: MonthlyReport) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'reports', rep.id));
      setReports((prev) => prev.filter((r) => r.id !== rep.id));
      showToast('ok', `Deleted ${rep.periodLabel} report.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reports/${rep.id}`);
    }
  };

  const handleAddScientist = async (data: {
    name: string;
    email: string;
    discipline: string;
    designation?: string;
    phone?: string;
    active: boolean;
  }) => {
    if (!user || !isAdmin) return;
    const id = buildSafeSlugId('sci');
    try {
      await setDoc(doc(db, 'scientists', id), {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadAdminData();
      showToast('ok', `Added ${data.name} to scientist roster.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `scientists/${id}`);
    }
  };

  const handleUpdateScientist = async (
    id: string,
    data: {
      name: string;
      email: string;
      discipline: string;
      designation?: string;
      phone?: string;
      active: boolean;
    }
  ) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'scientists', id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
      await loadAdminData();
      showToast('ok', `Updated ${data.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `scientists/${id}`);
    }
  };

  const handleDeleteScientist = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'scientists', id));
      setScientists((prev) => prev.filter((s) => s.id !== id));
      showToast('ok', 'Scientist removed from roster.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `scientists/${id}`);
    }
  };

  const handleSaveReminderConfig = async (cfg: Omit<ReminderConfig, 'updatedAt'>) => {
    if (!user || !isAdmin) return;
    try {
      await setDoc(doc(db, 'reminderConfigs', 'default'), {
        ...cfg,
        updatedAt: serverTimestamp(),
      });
      setReminderConfig({ ...cfg });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'reminderConfigs/default');
    }
  };

  const handleRecordReminderLogs = async (
    entries: Array<Omit<ReminderLog, 'id' | 'createdAt' | 'createdBy'>>
  ) => {
    if (!user || !isAdmin) return;
    try {
      for (const entry of entries) {
        const id = buildSafeSlugId('rlog');
        await setDoc(doc(db, 'reminderLogs', id), {
          ...entry,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reminderLogs');
    }
  };

  const handlePreviewCurrentForm = () => {
    setPreviewReport({
      id: 'preview',
      ownerId: user?.uid || 'public_scientist',
      ownerEmail: formScientistEmail.trim().toLowerCase(),
      scientistName: formScientistName || 'Scientist',
      discipline: formDiscipline || '—',
      year: selectedYear,
      month: selectedMonth,
      periodKey: formatPeriodKey(selectedYear, selectedMonth),
      periodLabel: formatPeriodLabel(selectedYear, selectedMonth),
      submissionDate: formSubmissionDate,
      status: 'draft',
      summaryMetrics: computeSummaryMetrics(formSections),
      sections: formSections,
    });
  };

  // ---- Signed-In Admin Workspace ----
  if (publicView === 'admin' && isAdmin) {
    const adminNavItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'consolidated', label: 'Consolidated Report', icon: Layers },
      { id: 'archive', label: 'Year/Month Archive', icon: Archive },
      { id: 'reminders', label: 'Email Reminders', icon: Mail },
      { id: 'scientists', label: 'Scientist Roster', icon: Users },
      { id: 'form', label: 'Submit Report', icon: FileText },
    ];

    const activeLabel = adminNavItems.find((n) => n.id === adminTab)?.label || 'Dashboard';

    return (
      <div className="min-h-screen bg-[#f7f8f7] flex">
        <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-[#e2e5e2] z-20 no-print">
          <div className="h-14 px-5 flex items-center border-b border-[#e2e5e2]">
            <button
              type="button"
              onClick={() => setPublicView('submit')}
              className="text-base font-bold tracking-tight text-[#14532d] whitespace-nowrap cursor-pointer"
            >
              KVK Pulwama
            </button>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#edf3ef] text-[#14532d] font-semibold'
                      : 'text-[#535e58] hover:bg-[#f4f6f4] hover:text-[#151b18]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="p-4 border-t border-[#e2e5e2] space-y-2.5">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#151b18] truncate">
                {user?.displayName || 'Programme Coordinator'}
              </div>
              <div className="text-[11px] text-[#6b756f] truncate">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d5dad5] rounded-md text-[#535e58] hover:text-[#151b18] hover:bg-[#f4f6f4] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
            <div className="relative w-64 bg-white h-full flex flex-col border-r border-[#e2e5e2]">
              <div className="h-14 px-5 flex items-center justify-between border-b border-[#e2e5e2]">
                <span className="text-base font-bold text-[#14532d]">KVK Pulwama</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAdminTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-md cursor-pointer ${
                        adminTab === item.id ? 'bg-[#edf3ef] text-[#14532d] font-semibold' : 'text-[#535e58]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
          <header className="h-14 bg-gradient-to-r from-[#0b351c] via-[#14532d] to-[#114226] border-b border-[#0a2a16] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_18px_-6px_rgba(11,53,28,0.45)] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-10 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-1.5 text-white/90 hover:text-white rounded-md hover:bg-white/10 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-xs text-white/75 truncate">
                Admin <span className="mx-1.5 text-white/40">/</span>
                <span className="text-white font-semibold">{activeLabel}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPublicView('submit')}
              className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-white/12 border border-white/25 rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 hover:bg-white hover:text-[#14532d] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_14px_rgba(0,0,0,0.24)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110" />
              View Public Form
            </button>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            {loadingData && reports.length === 0 ? (
              <div className="bg-white border border-[#e2e5e2] rounded-lg p-12 text-center text-sm text-[#535e58]">
                Loading submitted reports...
              </div>
            ) : adminTab === 'dashboard' ? (
              <DashboardView
                reports={reports}
                scientists={scientists}
                year={selectedYear}
                month={selectedMonth}
                onChangePeriod={(y, m) => {
                  setSelectedYear(y);
                  setSelectedMonth(m);
                }}
                availableYears={availableYears}
                isAdmin
                userEmail={user?.email || ''}
                onOpenForm={() => setAdminTab('form')}
                onPreviewReport={setPreviewReport}
                onGoToReminders={() => setAdminTab('reminders')}
              />
            ) : adminTab === 'consolidated' ? (
              <ConsolidatedReportView
                reports={reports}
                year={selectedYear}
                month={selectedMonth}
                availableYears={availableYears}
                onChangePeriod={(y, m) => {
                  setSelectedYear(y);
                  setSelectedMonth(m);
                }}
                onPreviewReport={setPreviewReport}
              />
            ) : adminTab === 'archive' ? (
              <ArchiveView
                reports={reports}
                scientists={scientists}
                availableYears={availableYears}
                isAdmin
                onPreviewReport={setPreviewReport}
                onDeleteReport={handleDeleteReport}
              />
            ) : adminTab === 'reminders' ? (
              <RemindersView
                year={selectedYear}
                month={selectedMonth}
                onChangePeriod={(y, m) => {
                  setSelectedYear(y);
                  setSelectedMonth(m);
                }}
                availableYears={availableYears}
                scientists={scientists}
                reports={reports}
                config={reminderConfig}
                logs={reminderLogs}
                onSaveConfig={handleSaveReminderConfig}
                onRecordLogs={handleRecordReminderLogs}
              />
            ) : adminTab === 'scientists' ? (
              <ScientistsView
                scientists={scientists}
                reports={reports}
                year={selectedYear}
                onAddScientist={handleAddScientist}
                onUpdateScientist={handleUpdateScientist}
                onDeleteScientist={handleDeleteScientist}
              />
            ) : (
              <MprFormView
                year={selectedYear}
                month={selectedMonth}
                onChangePeriod={(y, m) => {
                  setSelectedYear(y);
                  setSelectedMonth(m);
                }}
                scientistName={formScientistName}
                scientistEmail={formScientistEmail}
                discipline={formDiscipline}
                submissionDate={formSubmissionDate}
                onMetaChange={(field, val) => {
                  if (field === 'scientistName') setFormScientistName(val);
                  else if (field === 'scientistEmail') setFormScientistEmail(val);
                  else if (field === 'discipline') setFormDiscipline(val);
                  else setFormSubmissionDate(val);
                }}
                sections={formSections}
                onSectionsChange={setFormSections}
                existingReport={null}
                saving={savingForm}
                onSubmitReport={submitPublicReport}
                onPreview={handlePreviewCurrentForm}
                isAdmin
                publicMode
                hasSidebar
                availableYears={availableYears}
              />
            )}
          </main>
        </div>

        {previewReport && (
          <ReportPrintPreview
            report={previewReport}
            isAdmin
            onClose={() => setPreviewReport(null)}
            onReviewAction={handleReviewAction}
          />
        )}

        {toast && (
          <div
            className={`fixed top-16 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-md border text-xs font-medium shadow-sm no-print ${
              toast.type === 'ok'
                ? 'bg-white border-[#14532d]/40 text-[#14532d]'
                : 'bg-[#fef2f2] border-[#dc2626]/40 text-[#991b1b]'
            }`}
          >
            {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        )}
      </div>
    );
  }

  // ---- Simple Direct Public Window (No Sign-In Required!) ----
  return (
    <div className="min-h-screen bg-[#f7f8f7] text-[#151b18] flex flex-col">
      {/* Simple Clean Menu Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0b351c] via-[#14532d] to-[#114226] border-b border-[#0a2a16] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_24px_-8px_rgba(11,53,28,0.5)] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setPublicView('submit')}
            className="text-lg font-bold tracking-tight text-white drop-shadow-xs hover:text-[#dcfce7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            KVK Pulwama
          </button>

          <nav className="flex items-center gap-2 sm:gap-3 overflow-x-auto py-1">
            <button
              type="button"
              onClick={() => setPublicView('submit')}
              className={`group inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:translate-y-0 ${
                publicView === 'submit'
                  ? 'bg-white text-[#14532d] border-white shadow-[0_3px_12px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)]'
                  : 'bg-white/12 text-white border-white/25 backdrop-blur-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-white hover:text-[#14532d] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.24)]'
              }`}
            >
              <FilePlus2 className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110" />
              <span>Submit Monthly Progress Report</span>
            </button>
            <button
              type="button"
              onClick={() => setPublicView('format')}
              className={`group inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:translate-y-0 ${
                publicView === 'format'
                  ? 'bg-white text-[#14532d] border-white shadow-[0_3px_12px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)]'
                  : 'bg-white/12 text-white border-white/25 backdrop-blur-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-white hover:text-[#14532d] hover:border-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.24)]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110" />
              <span>Report Format</span>
            </button>
          </nav>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setPublicView('admin')}
              className="group inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:translate-y-0 bg-[#fef3c7] text-[#78350f] border-[#fde68a] shadow-[0_3px_12px_rgba(0,0,0,0.24)] hover:bg-[#fde68a] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(0,0,0,0.28)]"
            >
              <Lock className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110" />
              <span>Admin</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {publicView === 'submit' ? (
          submittedReceipt ? (
            <div className="max-w-xl mx-auto bg-white border border-[#e2e5e2] rounded-lg p-8 text-center space-y-5 mt-8">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#edf3ef] text-[#14532d]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-semibold text-[#151b18]">
                  Report Submitted Successfully
                </h1>
                <p className="text-sm text-[#535e58]">
                  Thank you, <strong>{submittedReceipt.scientistName}</strong>. Your{' '}
                  <strong>{submittedReceipt.periodLabel}</strong> Monthly Progress Report ({submittedReceipt.discipline}) has been saved to the database.
                </p>
              </div>
              <div className="bg-[#f7f8f7] border border-[#e2e5e2] rounded-md p-4 text-xs font-mono tabular-nums space-y-1 text-left">
                <div>Reference ID: <strong>{submittedReceipt.id}</strong></div>
                <div>Submitted On: <strong>{submittedReceipt.submissionDate}</strong></div>
                <div>Total Beneficiaries: <strong>{submittedReceipt.summaryMetrics.totalBeneficiaries}</strong></div>
                <div>OFT / FLD / Trainings: <strong>{submittedReceipt.summaryMetrics.oftCount} / {submittedReceipt.summaryMetrics.fldCount} / {submittedReceipt.summaryMetrics.trainingCount}</strong></div>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewReport(submittedReceipt)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#d5dad5] bg-white rounded-md hover:bg-[#f2f4f2] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF Copy
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportReportsToExcel(
                      [submittedReceipt],
                      [],
                      `${submittedReceipt.scientistName}_${submittedReceipt.periodKey}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#d5dad5] bg-white rounded-md hover:bg-[#f2f4f2] cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Download Excel
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-xs font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] cursor-pointer"
                >
                  Submit Another Report
                </button>
              </div>
            </div>
          ) : (
            <MprFormView
              year={selectedYear}
              month={selectedMonth}
              onChangePeriod={(y, m) => {
                setSelectedYear(y);
                setSelectedMonth(m);
              }}
              scientistName={formScientistName}
              scientistEmail={formScientistEmail}
              discipline={formDiscipline}
              submissionDate={formSubmissionDate}
              onMetaChange={(field, val) => {
                if (field === 'scientistName') setFormScientistName(val);
                else if (field === 'scientistEmail') setFormScientistEmail(val);
                else if (field === 'discipline') setFormDiscipline(val);
                else setFormSubmissionDate(val);
              }}
              sections={formSections}
              onSectionsChange={setFormSections}
              existingReport={null}
              saving={savingForm}
              onSubmitReport={submitPublicReport}
              onPreview={handlePreviewCurrentForm}
              isAdmin={false}
              publicMode
              hasSidebar={false}
              availableYears={availableYears}
            />
          )
        ) : publicView === 'format' ? (
          <ReportFormatView onStartSubmit={() => setPublicView('submit')} />
        ) : (
          <div className="max-w-md mx-auto bg-white border border-[#e2e5e2] rounded-lg p-8 mt-10 space-y-5">
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-[#151b18]">
                Admin Portal Sign-In
              </h1>
              <p className="text-xs text-[#535e58] leading-relaxed">
                Scientists do not need to sign in to submit reports. Sign in with the authorized Programme Coordinator account to view, filter month-wise and year-wise, export Excel/CSV, and send reminders.
              </p>
            </div>
            {user && !isAdmin && (
              <div className="text-xs text-[#92400e] bg-[#fffbeb] border border-[#f59e0b]/40 rounded-md px-3 py-2.5">
                Signed in as <strong>{user.email}</strong>, which does not have coordinator access. Please sign in with the authorized Programme Coordinator account.
              </div>
            )}
            {authError && (
              <div className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#dc2626]/30 rounded-md px-3 py-2">
                {authError}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleAdminSignIn}
                className="w-full py-2.5 px-4 text-sm font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Coordinator Google Account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAdminFromUrl();
                  setPublicView('submit');
                }}
                className="w-full py-2 px-4 text-xs font-medium border border-[#d5dad5] rounded-md text-[#535e58] hover:bg-[#f4f6f4] cursor-pointer"
              >
                Back to Report Form
              </button>
              {user && !isAdmin && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2 px-4 text-xs font-medium border border-[#d5dad5] rounded-md text-[#535e58] hover:bg-[#f4f6f4] cursor-pointer"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {previewReport && (
        <ReportPrintPreview
          report={previewReport}
          isAdmin={false}
          onClose={() => setPreviewReport(null)}
        />
      )}

      {toast && (
        <div
          className={`fixed top-16 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-md border text-xs font-medium shadow-sm no-print ${
            toast.type === 'ok'
              ? 'bg-white border-[#14532d]/40 text-[#14532d]'
              : 'bg-[#fef2f2] border-[#dc2626]/40 text-[#991b1b]'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainPortal />
    </ErrorBoundary>
  );
}
