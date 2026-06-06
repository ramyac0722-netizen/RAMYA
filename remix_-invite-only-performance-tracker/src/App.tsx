import React, { useState, useEffect, useCallback } from "react";
import { 
  User, UserRole, Project, Product, InventoryComponent, ToolItem, TaskItem, DocumentVaultItem, InviteCode, AuditLog, AppSettings 
} from "./types";
import { clientApi } from "./api";
import { 
  ShieldCheck, LayoutDashboard, UserSquare2, FolderGit2, BookOpen, 
  Settings, LogOut, Loader2, KeyRound, Wrench, FileText, CheckSquare, 
  HelpCircle, Menu, X, Landmark, Compass, Award, AlertTriangle, Moon, Sun, Lock, RotateCw, Wifi
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Views
import DashboardView from "./components/DashboardView";
import ProfilesView from "./components/ProfilesView";
import ProjectsView from "./components/ProjectsView";
import ProductsView from "./components/ProductsView";
import InventoryView from "./components/InventoryView";
import ToolsView from "./components/ToolsView";
import TasksView from "./components/TasksView";
import DocumentsView from "./components/DocumentsView";
import AdminPanel from "./components/AdminPanel";

type ActiveTab = "dashboard" | "profiles" | "projects" | "products" | "inventory" | "tools" | "tasks" | "documents" | "admin";

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themeMode, setThemeMode] = useState<"dark" | "light">("dark");

  // Auth Forms
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formName, setFormName] = useState("");
  const [formInvite, setFormInvite] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // App Global Collection States
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [components, setComponents] = useState<InventoryComponent[]>([]);
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [documents, setDocuments] = useState<DocumentVaultItem[]>([]);
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  // Sync Control states for Real-Time Synchronization modes
  const [syncInterval, setSyncInterval] = useState<number>(5000); // Default to Real-Time Mode (5 seconds)
  const [lastSyncTime, setLastSyncTime] = useState<Date>(new Date());
  const [secondsSinceSync, setSecondsSinceSync] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [isMfaPrompt, setIsMfaPrompt] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [showLoginNotification, setShowLoginNotification] = useState(false);

  // Check dark/light class on body
  useEffect(() => {
    const root = window.document.documentElement;
    if (themeMode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [themeMode]);

  // Check active session immediately on bootup
  const checkSession = useCallback(async () => {
    try {
      const data = await clientApi.verifySession();
      if (data && data.user) {
        setCurrentUser(data.user);
      }
    } catch {
      // Clean token state
      clientApi.logout();
    } finally {
      setSessionLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // Synchronise global indices
  const fetchAllData = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [
        resUsers, resProj, resProd, resComp, resTools, resTasks, resDocs, resSettings
      ] = await Promise.all([
        clientApi.getUsers(),
        clientApi.getProjects(),
        clientApi.getProducts(),
        clientApi.getComponents(),
        clientApi.getTools(),
        clientApi.getTasks(),
        clientApi.getDocuments(),
        clientApi.getAppSettings()
      ]);

      setUsers(resUsers);
      setProjects(resProj);
      setProducts(resProd);
      setComponents(resComp);
      setTools(resTools);
      setTasks(resTasks);
      setDocuments(resDocs);
      setSettings(resSettings);

      // Fetch Admins specific data sets
      if (currentUser.role === UserRole.ADMIN) {
        const resInv = await clientApi.getInvites();
        setInvites(resInv);
      }
    } catch (e: any) {
      const errMsg = String(e?.message || e);
      if (errMsg.includes("Unauthorized access") || errMsg.includes("invalid or has expired") || errMsg.includes("Session expired")) {
        console.warn("Session expired or unauthorized during background data fetch, logging out gracefully.");
        clientApi.logout().finally(() => {
          setCurrentUser(null);
          setSettings(null);
          setIsMfaPrompt(false);
        });
      } else {
        console.error("Index load aborted: ", e);
      }
    }
  }, [currentUser]);

  const fetchLogs = useCallback(async () => {
    if (!currentUser) return;
    try {
      const resLogs = await clientApi.getAuditLogs();
      setLogs(resLogs);
    } catch (e: any) {
      const errMsg = String(e?.message || e);
      if (errMsg.includes("Unauthorized access") || errMsg.includes("invalid or has expired") || errMsg.includes("Session expired")) {
        console.warn("Session expired or unauthorized during background audit logs fetch, logging out gracefully.");
        clientApi.logout().finally(() => {
          setCurrentUser(null);
          setSettings(null);
          setIsMfaPrompt(false);
        });
      } else {
        console.error("Audit load aborted: ", e);
      }
    }
  }, [currentUser]);

  const syncAll = useCallback(async () => {
    if (!currentUser) return;
    setIsSyncing(true);
    try {
      await Promise.all([fetchAllData(), fetchLogs()]);
      setLastSyncTime(new Date());
      setSecondsSinceSync(0);
    } catch (e) {
      console.error("Synergetic sync failure: ", e);
    } finally {
      setIsSyncing(false);
    }
  }, [currentUser, fetchAllData, fetchLogs]);

  useEffect(() => {
    if (currentUser) {
      syncAll();
    }
  }, [currentUser, syncAll]);

  // Background real-time syncing logs polling
  useEffect(() => {
    if (!currentUser || syncInterval === 0) return;
    const interval = setInterval(() => {
      syncAll();
    }, syncInterval);
    return () => clearInterval(interval);
  }, [currentUser, syncInterval, syncAll]);

  // Track seconds elapsed for the live last-synced badge
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsSinceSync(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auth Actions
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUsername.trim() || !formPassword.trim()) return;
    setAuthLoading(true);
    setAuthError("");
    try {
      const data: any = await clientApi.login(formUsername.trim(), formPassword.trim());
      
      // If administrative settings enforce MFA, trigger simulated challenge card
      if (data.mfaRequired) {
        setIsMfaPrompt(true);
        setFormInvite(""); // preserve credentials buffer
      } else {
        setCurrentUser(data.user);
        setActiveTab("dashboard");
        setShowLoginNotification(true);
      }
    } catch (err: any) {
      setAuthError(err.message || "Failed authentication bounds");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) return;
    setAuthLoading(true);
    setAuthError("");
    try {
      // Simulate mfa codes verification over headers
      const data = await clientApi.verifyMFA(formUsername.trim(), mfaCode.trim());
      setCurrentUser(data.user);
      setIsMfaPrompt(false);
      setFormUsername("");
      setFormPassword("");
      setFormName("");
      setMfaCode("");
      setActiveTab("dashboard");
      setShowLoginNotification(true);
    } catch (err: any) {
      setAuthError(err.message || "Invalid MFA Passcode simulation");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUsername.trim() || !formPassword.trim() || !formInvite.trim()) return;
    setAuthLoading(true);
    setAuthError("");
    try {
      const data = await clientApi.register({
        username: formUsername.trim().toLowerCase(),
        password: formPassword.trim(),
        name: formName.trim() || formUsername.trim(),
        inviteCode: formInvite.trim()
      });
      setCurrentUser(data.user);
      setActiveTab("dashboard");
    } catch (err: any) {
      setAuthError(err.message || "Failed registering");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await clientApi.logout();
    } finally {
      setCurrentUser(null);
      setSettings(null);
      setIsMfaPrompt(false);
    }
  };

  // Loading Screen
  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center font-mono text-xs text-zinc-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin shrink-0" />
        <span className="animate-pulse">DE-CRYPTING SESSION PRIVILEGES ENVELOPE...</span>
      </div>
    );
  }

  // --- UNAUTHENTICATED LOGIN CARD ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 selection:bg-indigo-505 selection:text-white dark">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6.5 shadow-2xl relative overflow-hidden space-y-6">
          
          {/* Top aesthetic headers */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500" />
          
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-full bg-indigo-950/40 border border-indigo-900/30 text-indigo-400 mx-auto shrink-0 mb-1">
              <ShieldCheck className="w-7 h-7" />
            </div>

            <h1 className="text-xl font-bold tracking-tight text-white font-sans">
              Career Login
            </h1>
            <p className="text-xs text-zinc-400 font-sans px-4">
              Private operator tracking system portal.
            </p>
          </div>

          {authError && (
            <div className="text-2xs bg-red-950/25 border border-red-900/30 p-3 rounded-lg text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {isMfaPrompt ? (
            // SIMULATED SECURED CHALLENGE CARD
            <form id="mfa-auth-shield" onSubmit={handleMfaSubmit} className="space-y-4">
              <div className="space-y-1 text-center bg-zinc-950/40 p-3 rounded border border-zinc-850">
                <span className="text-3xs font-mono text-zinc-400 uppercase tracking-widest block">Two-Factor Authentication</span>
                <p className="text-4xs text-zinc-500 pt-0.5">Please simulation enter code <code className="font-extrabold text-indigo-400 select-all font-mono">123456</code> to complete sign in protocol bounds.</p>
              </div>

              <div className="space-y-1">
                <label className="text-5xs font-mono text-zinc-400 uppercase tracking-widest">Simulation Secure Passcode</label>
                <input 
                  type="text" 
                  maxLength={6}
                  required 
                  value={mfaCode}
                  onChange={e => setMfaCode(e.target.value)}
                  placeholder="e.g. 123456"
                  className="w-full text-center text-sm tracking-widest font-mono bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-550 text-white"
                />
              </div>

              <button 
                type="submit" 
                disabled={authLoading}
                className="w-full bg-indigo-600 hover:bg-indigo-500 font-semibold text-xs py-2.5 rounded-lg text-center cursor-pointer text-white shadow"
              >
                {authLoading ? "Decrypting Bounds..." : "Authenticate Passcode"}
              </button>

              <button 
                type="button" 
                onClick={() => { setIsMfaPrompt(false); setAuthError(""); }}
                className="w-full text-center text-4xs font-mono text-zinc-500 hover:underline"
              >
                ← Back to core credential form
              </button>
            </form>
          ) : (
            // STANDARD PASS PROTOCOLS
            <div className="space-y-4">
              <form id="sign-in-form-gate" onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-5xs font-mono text-zinc-400 uppercase tracking-wider block">sign in</label>
                  <input 
                    type="text" 
                    required 
                    value={formUsername} 
                    onChange={e => setFormUsername(e.target.value)}
                    placeholder="Enter email or username"
                    className="w-full text-xs font-sans bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-550 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-5xs font-mono text-zinc-400 uppercase tracking-wider block">pass</label>
                  <input 
                    type="password" 
                    required 
                    value={formPassword} 
                    onChange={e => setFormPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full text-xs font-sans bg-zinc-950 border border-zinc-805 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-550 text-white"
                  />
                </div>

                <button 
                  type="submit" 
                  disabled={authLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 font-bold text-xs py-2.5 rounded-lg text-center cursor-pointer text-white shadow-md font-sans"
                >
                  {authLoading ? "Authenticating..." : "Sign In"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- LOGGED IN SECURED PORTAL LAYOUT ---
  return (
    <div className={`min-h-screen flex text-zinc-900 bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-105 transition-colors duration-200 selection:bg-indigo-500 selection:text-white ${themeMode === 'dark' ? 'dark' : ''}`}>
      
      {/* Dynamic Pop-up Tasks Notification on Login */}
      <AnimatePresence>
        {showLoginNotification && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-55 p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl max-w-md w-full shadow-2xl relative text-zinc-900 dark:text-zinc-100 font-sans"
            >
              <button 
                onClick={() => setShowLoginNotification(false)}
                className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 text-xl font-bold p-1 cursor-pointer"
              >
                ×
              </button>
              <div className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3 mb-4 font-sans">
                <div className="bg-indigo-100 dark:bg-indigo-950 p-2 rounded-xl text-indigo-650 dark:text-indigo-400 shrink-0">
                  <CheckSquare className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">Operational Pipeline Alert</h3>
                  <p className="text-[10px] text-emerald-600 font-mono font-bold uppercase">Secured Session Live</p>
                </div>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed font-sans">
                Welcome to the private console. The following task threads are currently assigned or active in the database index:
              </p>
              <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
                {tasks.filter(t => t.status !== "Completed" && t.status !== "Cancelled").length === 0 ? (
                  <div className="p-3 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg text-xs italic text-zinc-500">
                    Zero items pending. All task systems clear.
                  </div>
                ) : (
                  tasks.filter(t => t.status !== "Completed" && t.status !== "Cancelled").map((t, i) => (
                    <div key={t.id || i} className="p-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-zinc-900 dark:text-white truncate max-w-[200px]">{t.title}</span>
                        <span className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${
                          t.priority === "High" ? "bg-red-50 text-red-700 border-red-100 dark:bg-red-950/20 dark:text-red-400" :
                          t.priority === "Medium" ? "bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400" :
                          "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-350"
                        }`}>{t.priority}</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-450 line-clamp-1">{t.description}</p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                        <span>Due Date: {t.dueDate}</span>
                        <span className="text-indigo-555 font-semibold">[{t.status}]</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-5 flex justify-end">
                <button 
                  onClick={() => setShowLoginNotification(false)}
                  className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 font-medium px-4 py-2 rounded-lg cursor-pointer transition shadow"
                >
                  Acknowledge & Proceed
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SIDEBAR NAVIGATION COLUMN */}
      <AnimatePresence mode="wait">
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="w-64 bg-white border-r border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 shrink-0 flex flex-col justify-between hidden md:flex font-sans"
          >
            <div className="p-5.5 space-y-6">
              
              {/* App branded logo tag */}
              <div className="flex items-center gap-2.5 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                <div className="bg-indigo-600 text-white p-2 rounded-lg font-bold shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs font-bold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans uppercase">Perf-Track Port</h2>
                  <span className="text-5xs font-mono text-zinc-450 uppercase flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping inline-block" /> PRIVATE STABLE
                  </span>
                </div>
              </div>

              {/* Interactive operator user badge */}
              <div className="p-3 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-100 dark:border-zinc-850 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-900/35 flex items-center justify-center text-xs font-bold text-indigo-605">
                  {currentUser.username[0].toUpperCase()}
                </div>
                <div className="space-y-0.5 truncate">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-50 block truncate">@{currentUser.username}</span>
                  <span className="text-4xs font-mono text-zinc-450 uppercase block font-bold">Clearance: {currentUser.role}</span>
                </div>
              </div>

              {/* NAVIGATION NAV MATRIX */}
              <nav className="space-y-1 font-sans">
                {[
                  { id: "dashboard", label: "Dashboard Hub", icon: LayoutDashboard },
                  { id: "profiles", label: "Group Directory", icon: UserSquare2 },
                  { id: "projects", label: "Projects Vault", icon: FolderGit2 },
                  { id: "products", label: "Product", icon: Compass },
                  { id: "tasks", label: "Tasks & To-Dos", icon: CheckSquare },
                  
                  // Admin-disabled modules checking
                  { id: "inventory", label: "Hardware Matrix", icon: Landmark, disabled: settings ? !settings.modulePermissions.components : false },
                  { id: "tools", label: "Suite Tools", icon: Wrench, disabled: settings ? !settings.modulePermissions.tools : false },
                  { id: "documents", label: "Documents Vault", icon: FileText, disabled: settings ? !settings.modulePermissions.documents : false },
                  
                  // Admin panel checking
                  { id: "admin", label: "Elevated Admin", icon: Settings, adminOnly: true }
                ].map(nav => {
                  if (nav.adminOnly && currentUser.role !== UserRole.ADMIN) return null;
                  
                  const isSelected = activeTab === nav.id;

                  return (
                    <button
                      id={`sidebar-nav-${nav.id}`}
                      key={nav.id}
                      disabled={nav.disabled}
                      onClick={() => setActiveTab(nav.id as any)}
                      className={`w-full flex items-center justify-between text-xs font-medium py-2 px-3 rounded-lg cursor-pointer transition-all ${
                        nav.disabled ? 'opacity-35 cursor-not-allowed text-zinc-400' :
                        isSelected 
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' 
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-950'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <nav.icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'}`} />
                        <span>{nav.label}</span>
                      </div>

                      {nav.disabled && (
                        <span className="text-5xs font-mono bg-red-105 text-red-650 px-1 rounded flex items-center">
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

            </div>

            {/* Bottom controls theme switcher + logouts */}
            <div className="p-5.5 border-t border-zinc-100 dark:border-zinc-850 space-y-3.5 font-sans">
              
              <div className="flex items-center justify-between">
                <span className="text-4xs font-mono text-zinc-505 uppercase block">Theme Matrix:</span>
                <div className="flex bg-zinc-100 dark:bg-zinc-950 rounded p-0.5 border border-zinc-200 dark:border-zinc-800">
                  <button 
                    onClick={() => setThemeMode("light")} 
                    className={`p-1 rounded cursor-pointer ${themeMode === 'light' ? 'bg-white text-zinc-900 shadow-3xs' : 'text-zinc-500'}`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => setThemeMode("dark")} 
                    className={`p-1 rounded cursor-pointer ${themeMode === 'dark' ? 'bg-zinc-900 text-white shadow-3xs' : 'text-zinc-400'}`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full text-left text-xs text-red-500 hover:bg-red-55/10 py-2 px-3 rounded-lg hover:text-red-600 flex items-center gap-2 font-semibold cursor-pointer border border-transparent hover:border-red-500/10"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Terminate Session</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CORE FRAME VIRTUAL CLIENT */}
      <div className="grow flex flex-col min-h-screen overflow-x-hidden relative">
        
        {/* UPPER GLOBAL APP BAR BAR - WITH PREMIUM REAL-TIME WIRELESS SYNC STATUS AND CONTROLS */}
        <header className="bg-white border-b border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 h-16 shrink-0 flex items-center justify-between px-4 sm:px-6 z-10 font-sans">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-850 rounded text-zinc-500 cursor-pointer"
              title="Toggle Sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            
            {/* Real-time wireless indicator pill */}
            <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full select-none text-[10px] sm:text-2xs font-mono font-bold">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping shrink-0" />
              <Wifi className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span className="hidden xs:inline">REAL-TIME LIVE</span>
            </div>
          </div>

          {/* Sync frequency and manual refresh hub */}
          <div className="flex items-center gap-2 sm:gap-4">
            
            {/* Sync rate quick-select selector */}
            <div className="flex items-center gap-1 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[10px] sm:text-2xs">
              <span className="text-zinc-400 dark:text-zinc-500 font-mono font-medium hidden md:inline animate-pulse">Sync Rate:</span>
              <select
                value={syncInterval}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setSyncInterval(val);
                }}
                className="bg-transparent text-zinc-700 dark:text-zinc-300 font-bold outline-hidden cursor-pointer py-0 px-1 border-none focus:ring-0"
                title="Select Real-Time Syncing Interval"
              >
                <option value={3000} className="dark:bg-zinc-900">Real-Time (3s)</option>
                <option value={5000} className="dark:bg-zinc-900">Snappy (5s)</option>
                <option value={10000} className="dark:bg-zinc-900">Standard (10s)</option>
                <option value={30000} className="dark:bg-zinc-900">Relaxed (30s)</option>
                <option value={0} className="dark:bg-zinc-900">Manual Only</option>
              </select>
            </div>

            {/* Sync status and manual force sync click action */}
            <div className="flex items-center gap-2">
              <div className="text-right text-[10px] font-mono leading-none hidden sm:block">
                <span className="text-zinc-500 dark:text-zinc-400 block font-bold">
                  {syncInterval === 0 ? "Manual update mode" : `Live polling @ ${(syncInterval/1000).toFixed(0)}s`}
                </span>
                <span className="text-zinc-400 dark:text-zinc-500 text-[9px]">
                  {secondsSinceSync < 5 ? "Synced just now" : `Last synced: ${secondsSinceSync}s ago`}
                </span>
              </div>

              <button
                type="button"
                onClick={syncAll}
                disabled={isSyncing}
                className="p-1.5 sm:p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-650 dark:bg-indigo-950/45 dark:hover:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/30 rounded-lg cursor-pointer transition shadow-xs hover:shadow-sm active:scale-95 disabled:opacity-50 shrink-0"
                title="Force Synchronize All Data Now"
              >
                <RotateCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isSyncing ? "animate-spin" : ""}`} />
              </button>
            </div>

          </div>
        </header>

        {/* CORE SCROLL VIEW INTERFACES */}
        <main className="grow p-6 md:p-8 max-w-7xl mx-auto w-full overflow-y-auto space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              
              {/* Active Tab Router Switchboard */}
              {activeTab === "dashboard" && (
                <DashboardView 
                  onNavigate={(tab) => {
                    if (tab === "components") {
                      setActiveTab("inventory");
                    } else {
                      setActiveTab(tab as any);
                    }
                  }}
                />
              )}

              {activeTab === "profiles" && (
                <ProfilesView 
                  currentUser={currentUser}
                  users={users}
                  onRefreshSession={checkSession}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "projects" && (
                <ProjectsView 
                  currentUser={currentUser}
                  projects={projects}
                  documents={documents}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "products" && (
                <ProductsView 
                  currentUser={currentUser}
                  products={products}
                  documents={documents}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "tasks" && (
                <TasksView 
                  currentUser={currentUser}
                  users={users}
                  tasks={tasks}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "inventory" && (
                <InventoryView 
                  currentUser={currentUser}
                  components={components}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "tools" && (
                <ToolsView 
                  currentUser={currentUser}
                  tools={tools}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {activeTab === "documents" && (
                <DocumentsView 
                  currentUser={currentUser}
                  projects={projects}
                  documents={documents}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

              {(activeTab === "admin" && currentUser.role === UserRole.ADMIN && settings) && (
                <AdminPanel 
                  currentUser={currentUser}
                  users={users}
                  invites={invites}
                  logs={logs}
                  settings={settings}
                  onRefresh={fetchAllData}
                  onRefreshLogs={fetchLogs}
                />
              )}

            </motion.div>
          </AnimatePresence>
        </main>

      </div>
    </div>
  );
}
