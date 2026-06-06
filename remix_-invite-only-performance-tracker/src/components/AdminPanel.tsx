import React, { useState } from "react";
import { User, UserRole, InviteCode, AuditLog, AppSettings } from "../types";
import { clientApi } from "../api";
import { 
  Users, Key, ShieldCheck, ToggleLeft, Activity, Trash2, 
  Plus, Check, Sliders, Play, Square, RefreshCcw, Power, UserMinus
} from "lucide-react";
import { motion } from "motion/react";

interface AdminPanelProps {
  currentUser: User;
  users: User[];
  invites: InviteCode[];
  logs: AuditLog[];
  settings: AppSettings;
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

export default function AdminPanel({
  currentUser,
  users,
  invites,
  logs,
  settings,
  onRefresh,
  onRefreshLogs
}: AdminPanelProps) {
  const [createdCode, setCreatedCode] = useState("");
  const [logSearchQuery, setLogSearchQuery] = useState("");
  
  // States
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  // Generate invite code
  const handleGenerateInvite = async () => {
    setLoading(true);
    setMsg({ type: "", text: "" });
    try {
      const payload = await clientApi.generateInvite();
      setCreatedCode(payload.code);
      setMsg({ type: "success", text: "New single-use invitation code securely allocated." });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed generating invite." });
    } finally {
      setLoading(false);
    }
  };

  // Alter User Status
  const handleUpdateRole = async (targetUser: User, val: UserRole) => {
    try {
      await clientApi.updateUserStatus(targetUser.id, { role: val });
      setMsg({ type: "success", text: `User @${targetUser.username} upgraded to role "${val}".` });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed update role" });
    }
  };

  const handleToggleActivate = async (targetUser: User) => {
    try {
      const nextActive = !targetUser.isActive;
      await clientApi.updateUserStatus(targetUser.id, { isActive: nextActive });
      setMsg({ type: "success", text: `User @${targetUser.username} is now ${nextActive ? "Active" : "Banned"}.` });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed activating user" });
    }
  };

  // Global settings toggles
  const handleToggleModuleSetting = async (field: keyof AppSettings["modulePermissions"]) => {
    const nextVal = !settings.modulePermissions[field];
    try {
      await clientApi.updateAppSettings({
        modulePermissions: {
          ...settings.modulePermissions,
          [field]: nextVal
        }
      });
      setMsg({ type: "success", text: `Global feature "${field}" toggled successfully.` });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed updating apps configurations" });
    }
  };

  const handleToggleTwoFactorSimulated = async () => {
    try {
      await clientApi.updateAppSettings({
        enforceMFA: !settings.enforceMFA
      });
      setMsg({ type: "success", text: `MFA enforcement toggled to ${!settings.enforceMFA ? "ON" : "OFF"}.` });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed setting MFA" });
    }
  };

  // Filter logs list
  const filteredLogs = logs.filter(l => 
    l.userName.toLowerCase().includes(logSearchQuery.toLowerCase()) ||
    l.action.toLowerCase().includes(logSearchQuery.toLowerCase()) ||
    (l.details && l.details.toLowerCase().includes(logSearchQuery.toLowerCase()))
  );

  return (
    <div id="admin-panel" className="space-y-6">
      
      {/* Header element */}
      <div className="flex items-center justify-between border-b border-zinc-150 dark:border-zinc-850 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Elevated Administrator Port
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            System moderation tools: Generate secure invites, moderate status profiles, and toggle feature settings globally.
          </p>
        </div>

        <button 
          onClick={() => { onRefresh(); onRefreshLogs(); }}
          className="p-2 border border-zinc-200 dark:border-zinc-800 rounded bg-white dark:bg-zinc-950 text-zinc-550 hover:bg-zinc-100 dark:hover:bg-zinc-850 cursor-pointer"
          title="Sync Telemetries"
        >
          <RefreshCcw className="w-4 h-4 shrink-0 animate-spin-reverse" />
        </button>
      </div>

      {msg.text && (
        <div className={`text-xs p-3 rounded-lg border ${msg.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/15 text-emerald-800 dark:text-emerald-300 border-emerald-100' : 'bg-red-50 dark:bg-red-950/15 text-red-800 dark:text-red-300 border-red-111'}`}>
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
        
        {/* LEFT COLUMN: ACTIVE MEMBER LIST + STATUS MODS */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3">
              <span className="text-xs font-extrabold text-zinc-855 dark:text-zinc-200 uppercase tracking-wide flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-500" /> Moderated Member Accounts
              </span>
              <span className="text-3xs font-mono bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 rounded-full font-bold">
                {users.length} Active Node Group
              </span>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-850 space-y-2">
              {users.map((item, idx) => (
                <div id={`moderation-user-row-${idx}`} key={item.id} className="pt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap font-sans">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-50">@{item.username}</span>
                      <span className="text-zinc-400 font-medium">({item.name})</span>
                      <span className={`text-5xs font-mono font-bold uppercase rounded px-1.5 border ${
                        item.role === UserRole.ADMIN ? 'bg-indigo-50 border-indigo-150 text-indigo-705 dark:bg-indigo-950/20 dark:text-indigo-400' : 'bg-zinc-50 border-zinc-200 text-zinc-500 dark:bg-zinc-800/20 dark:text-zinc-350'
                      }`}>
                        {item.role}
                      </span>
                    </div>
                    <p className="text-3xs font-mono text-zinc-400">Created: {new Date(item.createdAt).toLocaleDateString()}</p>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex items-center gap-2.5 w-full sm:w-auto font-sans justify-end">
                    
                    {/* Role toggler */}
                    <select
                      id={`moderation-user-role-${item.id}`}
                      value={item.role}
                      onChange={e => handleUpdateRole(item, e.target.value as UserRole)}
                      disabled={item.id === currentUser.id}
                      className="text-3xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded p-1 cursor-pointer"
                    >
                      <option value={UserRole.ADMIN}>Admin</option>
                      <option value={UserRole.MEMBER}>Member / Friend</option>
                    </select>

                    {/* Active/Banned checker toggle */}
                    <button
                      id={`moderation-user-status-btn-${item.id}`}
                      onClick={() => handleToggleActivate(item)}
                      disabled={item.id === currentUser.id}
                      className={`text-3xs font-mono font-bold px-2 py-1 rounded cursor-pointer border ${
                        item.isActive 
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/15 dark:text-emerald-305 border-emerald-100 hover:bg-emerald-100' 
                          : 'bg-red-50 text-red-800 dark:bg-red-955/20 dark:text-red-400 border-red-101 hover:bg-red-100'
                      }`}
                    >
                      {item.isActive ? "Active Node" : "Banned Log"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ADVANCED GLOBAL SYSTEM MODULE SWITCHERS */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-205 dark:border-zinc-800 rounded-xl p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-150 dark:border-zinc-850 pb-3">
              <span className="text-xs font-extrabold text-zinc-855 dark:text-zinc-200 uppercase tracking-widest flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-505" /> Global Module Toggle Switches
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/80 rounded-xl border border-zinc-100 dark:border-zinc-850 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-zinc-850 dark:text-zinc-102 block">Materials Directory</span>
                  <p className="text-5xs font-mono text-zinc-450 uppercase">Components module toggles</p>
                </div>
                <button
                  id="toggle-setting-components" 
                  onClick={() => handleToggleModuleSetting("components")}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${settings.modulePermissions.components ? 'text-indigo-500' : 'text-zinc-400'}`}
                >
                  <Power className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/80 rounded-xl border border-zinc-100 dark:border-zinc-850 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-zinc-850 dark:text-zinc-102 block">Repository Library</span>
                  <p className="text-5xs font-mono text-zinc-450 uppercase">Shared tools directories</p>
                </div>
                <button 
                  id="toggle-setting-tools"
                  onClick={() => handleToggleModuleSetting("tools")}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${settings.modulePermissions.tools ? 'text-indigo-500' : 'text-zinc-400'}`}
                >
                  <Power className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/80 rounded-xl border border-zinc-100 dark:border-zinc-850 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-zinc-850 dark:text-zinc-102 block">Cipher Vault Drawer</span>
                  <p className="text-5xs font-mono text-zinc-450 uppercase">Confidential docs schemas</p>
                </div>
                <button 
                  id="toggle-setting-documents"
                  onClick={() => handleToggleModuleSetting("documents")}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${settings.modulePermissions.documents ? 'text-indigo-500' : 'text-zinc-400'}`}
                >
                  <Power className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/80 rounded-xl border border-zinc-100 dark:border-zinc-850 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-zinc-850 dark:text-zinc-102 block">Multi-Factor Authentication</span>
                  <p className="text-5xs font-mono text-zinc-450 uppercase">Mock compliance enforcement</p>
                </div>
                <button 
                  id="toggle-setting-mfa"
                  onClick={handleToggleTwoFactorSimulated}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${settings.enforceMFA ? 'text-indigo-500' : 'text-zinc-400'}`}
                >
                  <Power className="w-5 h-5" />
                </button>
              </div>

            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: GENERATE VOUCHERS + ACTIVE SINGLE USE INVITE LIST */}
        <div className="space-y-6">
          
          {/* Invite Builder */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-150 dark:border-zinc-850 pb-3">
              <span className="text-xs font-extrabold text-zinc-855 dark:text-zinc-200 uppercase tracking-widest flex items-center gap-1.5">
                <Key className="w-4 h-4 text-indigo-500" /> Sieve Invite Codes
              </span>
            </div>

            <p className="text-xs text-zinc-505 leading-relaxed font-sans">
              Allocates single-use alpha-numeric invite hashes. Anyone possessing these vouchers can register. Once used, the voucher immediately triggers delete state.
            </p>

            <button
              onClick={handleGenerateInvite}
              disabled={loading}
              className="w-full bg-indigo-650 hover:bg-indigo-600 text-white font-semibold text-xs py-2.5 rounded-lg text-center cursor-pointer font-sans transition-all"
            >
              {loading ? "Aligning vouchers..." : "Generate Invite Token"}
            </button>

            {createdCode && (
              <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded-lg select-all">
                <span className="text-5xs font-mono text-zinc-450 uppercase block mb-1">ALLOCATED TOKEN (COPY SAFE):</span>
                <span className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400 block break-all">{createdCode}</span>
              </div>
            )}

            {/* Existing unresolved invites listing */}
            <div className="space-y-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-850 font-mono text-3xs text-zinc-500">
              <span className="font-bold uppercase tracking-wider block">Outstanding Unused Vouchers ({invites.length})</span>
              
              {invites.length === 0 ? (
                <span className="italic block text-zinc-400">No unused code sheets active in index.</span>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {invites.map(inv => (
                    <div id={`unused-invite-row-${inv.code}`} key={inv.code} className="flex justify-between items-center bg-zinc-50 dark:bg-zinc-950 p-2 rounded border border-zinc-100 dark:border-zinc-850 select-all">
                      <span>{inv.code}</span>
                      <span className="text-emerald-555 font-bold uppercase text-5xs">STANDBY</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* REAL TIME AUDIT MATRIX SEARCH LIST */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl p-5 shadow-3xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-150 dark:border-zinc-850 pb-3">
              <span className="text-xs font-extrabold text-zinc-855 dark:text-zinc-200 uppercase tracking-widest flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-500" /> Deep Audit Engine
              </span>
            </div>

            <input 
              id="admin-logs-search"
              type="text"
              value={logSearchQuery}
              onChange={e => setLogSearchQuery(e.target.value)}
              placeholder="Search audit actions, users, IPs..."
              className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-201 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100 focus:outline-none"
            />

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1 font-mono text-3xs text-zinc-500">
              {filteredLogs.slice(0, 100).map((log, lidx) => (
                <div id={`audit-panel-log-item-${lidx}`} key={log.id} className="p-2 border-b border-zinc-100 dark:border-zinc-850/60 leading-normal pb-2 last:border-none">
                  <div className="flex items-center justify-between text-zinc-400 font-bold mb-0.5">
                    <span>@{log.userName}</span>
                    <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-zinc-755 dark:text-zinc-300"><span className="text-indigo-500 font-semibold">{log.action}:</span> {log.details}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
