import React, { useState, useEffect } from "react";
import { User, UserRole } from "../types";
import { 
  User as UserIcon, Phone, BookOpen, Cpu, Edit3, Camera, 
  Check, X, AlertCircle, Sparkles, Calendar, TrendingUp
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

interface StudentProfile {
  id: string;
  name: string;
  photoUrl: string;
  contact: string;
  studying: string;
  skills: string;
}

interface AttendanceHistory {
  date: string;
  p1Status: "Present" | "Absent" | "Late";
  p2Status: "Present" | "Absent" | "Late";
}

// Default preseed profiles
const DEFAULT_PROFILE_1: StudentProfile = {
  id: "profile-1",
  name: "Registrant Profile 01",
  photoUrl: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80",
  contact: "unconfigured@workspace.org",
  studying: "Degree / Program Specification",
  skills: "React, TypeScript, Electronics Design"
};

const DEFAULT_PROFILE_2: StudentProfile = {
  id: "profile-2",
  name: "Registrant Profile 02",
  photoUrl: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200&auto=format&fit=crop&q=80",
  contact: "unconfigured@workspace.org",
  studying: "Degree / Program Specification",
  skills: "System Architecture, Operations Management"
};

// Seed 6 days of historical data + interactive today
const INITIAL_ATTENDANCE_HISTORY: AttendanceHistory[] = [];

export default function DashboardView({ onNavigate }: DashboardViewProps) {
  // Profiles state
  const [profile1, setProfile1] = useState<StudentProfile>(() => {
    const saved = localStorage.getItem("student_profile_1");
    return saved ? JSON.parse(saved) : DEFAULT_PROFILE_1;
  });

  const [profile2, setProfile2] = useState<StudentProfile>(() => {
    const saved = localStorage.getItem("student_profile_2");
    return saved ? JSON.parse(saved) : DEFAULT_PROFILE_2;
  });

  // Today's attendance state
  const [todayP1, setTodayP1] = useState<"Present" | "Absent" | "Late">("Present");
  const [todayP2, setTodayP2] = useState<"Present" | "Absent" | "Late">("Present");

  // Save changes to localStorage helper
  useEffect(() => {
    localStorage.setItem("student_profile_1", JSON.stringify(profile1));
  }, [profile1]);

  useEffect(() => {
    localStorage.setItem("student_profile_2", JSON.stringify(profile2));
  }, [profile2]);

  // Loading interactive history
  const [historyList, setHistoryList] = useState<AttendanceHistory[]>(() => {
    const saved = localStorage.getItem("attendance_history_log");
    return saved ? JSON.parse(saved) : INITIAL_ATTENDANCE_HISTORY;
  });

  // Track if marked today
  const [isTodaySubmitted, setIsTodaySubmitted] = useState(false);

  // Sync today's choices to history list
  const handleMarkAttendance = () => {
    const todayLabel = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit" });
    const existsIndex = historyList.findIndex(h => h.date === todayLabel);

    if (existsIndex > -1) {
      const nextList = [...historyList];
      nextList[existsIndex] = {
        date: todayLabel,
        p1Status: todayP1,
        p2Status: todayP2
      };
      setHistoryList(nextList);
      localStorage.setItem("attendance_history_log", JSON.stringify(nextList));
    } else {
      const nextList = [
        ...historyList,
        { date: todayLabel, p1Status: todayP1, p2Status: todayP2 }
      ];
      setHistoryList(nextList);
      localStorage.setItem("attendance_history_log", JSON.stringify(nextList));
    }
    setIsTodaySubmitted(true);
    setTimeout(() => setIsTodaySubmitted(false), 3000); // clear visual feedback
  };

  // Editing profile modal control
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formPhoto, setFormPhoto] = useState("");
  const [formContact, setFormContact] = useState("");
  const [formStudying, setFormStudying] = useState("");
  const [formSkills, setFormSkills] = useState("");

  const handleOpenEdit = (prof: StudentProfile) => {
    setEditingProfileId(prof.id);
    setFormName(prof.name);
    setFormPhoto(prof.photoUrl);
    setFormContact(prof.contact);
    setFormStudying(prof.studying);
    setFormSkills(prof.skills);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProfileId === "profile-1") {
      setProfile1({
        id: "profile-1",
        name: formName,
        photoUrl: formPhoto,
        contact: formContact,
        studying: formStudying,
        skills: formSkills
      });
    } else if (editingProfileId === "profile-2") {
      setProfile2({
        id: "profile-2",
        name: formName,
        photoUrl: formPhoto,
        contact: formContact,
        studying: formStudying,
        skills: formSkills
      });
    }
    setEditingProfileId(null);
  };

  // Profile image upload reader helper
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          setFormPhoto(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Compute stats for SVG Graph breakdown
  const statsBreakdown = (() => {
    let p1Pres = 0, p1Abs = 0, p1Late = 0;
    let p2Pres = 0, p2Abs = 0, p2Late = 0;

    historyList.forEach(item => {
      if (item.p1Status === "Present") p1Pres++;
      else if (item.p1Status === "Absent") p1Abs++;
      else if (item.p1Status === "Late") p1Late++;

      if (item.p2Status === "Present") p2Pres++;
      else if (item.p2Status === "Absent") p2Abs++;
      else if (item.p2Status === "Late") p2Late++;
    });

    // Add today's choices to cumulative counts to make live feedback direct
    if (todayP1 === "Present") p1Pres++;
    else if (todayP1 === "Absent") p1Abs++;
    else if (todayP1 === "Late") p1Late++;

    if (todayP2 === "Present") p2Pres++;
    else if (todayP2 === "Absent") p2Abs++;
    else if (todayP2 === "Late") p2Late++;

    return {
      p1: { present: p1Pres, absent: p1Abs, late: p1Late },
      p2: { present: p2Pres, absent: p2Abs, late: p2Late }
    };
  })();

  const maxTicks = Math.max(
    statsBreakdown.p1.present, statsBreakdown.p1.absent, statsBreakdown.p1.late,
    statsBreakdown.p2.present, statsBreakdown.p2.absent, statsBreakdown.p2.late,
    1
  );

  return (
    <div id="simplified-dashboard" className="space-y-8 font-sans">
      
      {/* 1. Header Hero Display */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-805 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans flex items-center gap-2">
            Workspace Hub Matrix
            <Sparkles className="w-4 h-4 text-indigo-500 animate-pulse" />
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans">
            Minimalist operator core featuring user portrait registries and dynamic interactive telemetry tracking.
          </p>
        </div>
        <div className="text-[10px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-300 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 self-start md:self-auto flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-indigo-405" />
          <span>Active Session Node: Stable</span>
        </div>
      </div>

      {/* 2. Directory Section: Two Portrait Rectangles inside Grid */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
          <UserIcon className="w-4 h-4 text-indigo-554 shrink-0" />
          <h2 className="text-xs font-mono uppercase font-bold tracking-wider select-none">Registrar Directory Portraits</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Portrait card for Aaron (P1) */}
          <div 
            id="profile-portrait-1"
            onClick={() => handleOpenEdit(profile1)}
            className="group relative bg-white dark:bg-zinc-900 border border-zinc-205 dark:border-zinc-800 p-5 rounded-2xl shadow-3xs cursor-pointer hover:border-indigo-500/70 dark:hover:border-indigo-500/50 hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col sm:flex-row gap-5"
          >
            {/* Corner edit icon placeholder */}
            <div className="absolute top-4 right-4 bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
              <Edit3 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            </div>

            {/* Rounded portrait square image */}
            <div className="w-full sm:w-36 h-48 sm:h-36 shrink-0 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 relative shadow-sm">
              <img 
                src={profile1.photoUrl || null} 
                alt={profile1.name} 
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </div>

            {/* Profile fields annotations */}
            <div className="space-y-2.5 flex-1 min-w-0">
              <div>
                <span className="text-[9px] font-mono font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block">PORTRAIT REGIONAL ID #01</span>
                <span className="text-sm font-semibold text-zinc-901 dark:text-zinc-50 block tracking-tight font-sans mt-0.5 truncate">{profile1.name}</span>
              </div>

              <div className="space-y-1 text-2xs text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-1.5 truncate">
                  <Phone className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="truncate">{profile1.contact}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">{profile1.studying}</span>
                </div>
              </div>

              {profile1.skills && (
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-850">
                  <span className="text-[9px] font-mono font-bold text-zinc-400 uppercase tracking-wider block">Specialty Matrix</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {profile1.skills.split(",").map((sk, idx) => (
                      <span key={idx} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-350 text-[9px] font-medium font-mono px-2 py-0.5 rounded">
                        {sk.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Portrait card for Bheem (P2) */}
          <div 
            id="profile-portrait-2"
            onClick={() => handleOpenEdit(profile2)}
            className="group relative bg-white dark:bg-zinc-900 border border-zinc-205 dark:border-zinc-800 p-5 rounded-2xl shadow-3xs cursor-pointer hover:border-indigo-500/70 dark:hover:border-indigo-500/50 hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col sm:flex-row gap-5"
          >
            {/* Corner edit icon placeholder */}
            <div className="absolute top-4 right-4 bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
              <Edit3 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            </div>

            {/* Rounded portrait square image */}
            <div className="w-full sm:w-36 h-48 sm:h-36 shrink-0 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 relative shadow-sm">
              <img 
                src={profile2.photoUrl || null} 
                alt={profile2.name} 
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </div>

            {/* Profile fields annotations */}
            <div className="space-y-2.5 flex-1 min-w-0">
              <div>
                <span className="text-[9px] font-mono font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block">PORTRAIT REGIONAL ID #02</span>
                <span className="text-sm font-semibold text-zinc-901 dark:text-zinc-50 block tracking-tight font-sans mt-0.5 truncate">{profile2.name}</span>
              </div>

              <div className="space-y-1 text-2xs text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-1.5 truncate">
                  <Phone className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="truncate">{profile2.contact}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">{profile2.studying}</span>
                </div>
              </div>

              {profile2.skills && (
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-850">
                  <span className="text-[9px] font-mono font-bold text-zinc-400 uppercase tracking-wider block">Specialty Matrix</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {profile2.skills.split(",").map((sk, idx) => (
                      <span key={idx} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-350 text-[9px] font-medium font-mono px-2 py-0.5 rounded">
                        {sk.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* 3. Bottom Block split: Attendance Tracker sheet & Attendance Trend dynamic SVG graph */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        
        {/* Attendance interactive Daily sheet */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 border-b border-zinc-105 dark:border-zinc-800 pb-3 font-sans">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase text-zinc-400 tracking-wider">Dynamic Attendance Register</h3>
                <span className="text-sm font-semibold tracking-tight text-zinc-850 dark:text-zinc-50 block mt-0.5">Today's Attendance Status</span>
              </div>
              <span className="text-[10px] font-mono font-bold text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 rounded">
                {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
              </span>
            </div>

            <p className="text-2xs text-zinc-500 dark:text-zinc-405 mb-4">
              Marks status dynamically taken from above Portrait names. Modifying portrait credentials instantly synchronizes registrar tags below.
            </p>

            {/* Sheet row lists */}
            <div className="space-y-4 font-sans text-xs">
              
              {/* Row Student 1 */}
              <div 
                id="attendance-row-profile-1"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-xl"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-7 bg-indigo-600 rounded-full shrink-0" />
                  <div>
                    <span className="font-extrabold text-zinc-900 dark:text-white block">{profile1.name}</span>
                    <span className="text-[9px] font-mono text-zinc-400 block uppercase tracking-wider">Profile ID #01</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {[
                    { status: "Present", color: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 border-emerald-100 dark:border-emerald-900/40" },
                    { status: "Absent", color: "text-red-700 bg-red-50 dark:bg-red-950/20 hover:bg-red-100 border-red-100 dark:border-red-900/40" },
                    { status: "Late", color: "text-amber-700 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 border-amber-100 dark:border-amber-900/40" }
                  ].map(opt => {
                    const isActive = todayP1 === opt.status;
                    return (
                      <button
                        key={opt.status}
                        onClick={() => setTodayP1(opt.status as any)}
                        className={`text-2xs px-3 py-1 cursor-pointer rounded-lg border font-medium transition-all ${
                          isActive 
                            ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs scale-102 border-transparent" 
                            : `text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40 hover:bg-zinc-200/50 dark:hover:bg-zinc-800 border-transparent`
                        }`}
                      >
                        {opt.status}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row Student 2 */}
              <div 
                id="attendance-row-profile-2"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-xl"
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-7 bg-indigo-600 rounded-full shrink-0" />
                  <div>
                    <span className="font-extrabold text-zinc-900 dark:text-white block">{profile2.name}</span>
                    <span className="text-[9px] font-mono text-zinc-400 block uppercase tracking-wider">Profile ID #02</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {[
                    { status: "Present", color: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 border-emerald-100 dark:border-emerald-900/40" },
                    { status: "Absent", color: "text-red-700 bg-red-50 dark:bg-red-950/20 hover:bg-red-100 border-red-100 dark:border-red-900/40" },
                    { status: "Late", color: "text-amber-700 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 border-amber-100 dark:border-amber-900/40" }
                  ].map(opt => {
                    const isActive = todayP2 === opt.status;
                    return (
                      <button
                        key={opt.status}
                        onClick={() => setTodayP2(opt.status as any)}
                        className={`text-2xs px-3 py-1 cursor-pointer rounded-lg border font-medium transition-all ${
                          isActive 
                            ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs scale-102 border-transparent" 
                            : `text-zinc-500 bg-zinc-100/50 dark:bg-zinc-800/40 hover:bg-zinc-200/50 dark:hover:bg-zinc-800 border-transparent`
                        }`}
                      >
                        {opt.status}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-zinc-100 dark:border-zinc-850 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-4xs font-mono uppercase text-zinc-400">
              Secured Record Logging Console
            </span>
            <button
              id="confirm-mark-att-btn"
              onClick={handleMarkAttendance}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4.5 py-2 rounded-lg cursor-pointer transition shadow flex items-center gap-1 justify-center self-stretch sm:self-auto"
            >
              {isTodaySubmitted ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Marked!</span>
                </>
              ) : (
                <span>Lock Daily Registry</span>
              )}
            </button>
          </div>
        </div>

        {/* Dynamic SVG Attendance Trend Grouped Bar chart */}
        <div className="bg-white dark:bg-zinc-905 border border-zinc-200 dark:border-zinc-800 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase text-zinc-400 tracking-wider">Attendance Breakdown Metrics</h3>
                <span className="text-sm font-semibold tracking-tight text-zinc-850 dark:text-zinc-50 block mt-0.5">Cumulative Dynamic Status</span>
              </div>
              <TrendingUp className="w-4 h-4 text-emerald-500" />
            </div>
            
            <p className="text-4xs font-mono uppercase text-zinc-400 mb-6">
              Recalculates instantly upon today's choices
            </p>

            {/* PURE SVG CHART FRAME */}
            <div className="w-full flex items-center justify-center py-2">
              <svg className="w-full max-w-[420px]" viewBox="0 0 400 220" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Horizontal reference lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                  const y = 20 + ratio * 150;
                  const val = Math.round(maxTicks - ratio * maxTicks);
                  return (
                    <g key={i} className="opacity-40">
                      <line x1="30" y1={y} x2="380" y2={y} stroke="currentColor" className="text-zinc-200 dark:text-zinc-800" strokeWidth="1" strokeDasharray="3 3" />
                      <text x="5" y={y + 4} fill="currentColor" className="text-zinc-400 font-mono text-[9px] font-bold">{val}</text>
                    </g>
                  );
                })}

                {/* Profile #1 (Left grouped block) */}
                <g>
                  {/* Label background */}
                  <rect x="50" y="185" width="130" height="24" rx="6" fill="currentColor" className="text-zinc-50/50 dark:text-zinc-950/20 border border-zinc-100" />
                  <text x="115" y="200" textAnchor="middle" fill="currentColor" className="text-zinc-650 dark:text-zinc-350 font-bold text-[9px] uppercase tracking-wider">
                    {profile1.name.split(" ")[0]} (ID#01)
                  </text>

                  {/* Bars - Present */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p1.present / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="65" y={170 - h} width="16" height={h} rx="3" fill="#10B981" />
                        <text x="73" y={165 - h} textAnchor="middle" fill="#10B981" className="font-mono text-[9px] font-bold">{statsBreakdown.p1.present}</text>
                      </>
                    );
                  })()}

                  {/* Bars - Absent */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p1.absent / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="95" y={170 - h} width="16" height={h} rx="3" fill="#EF4444" />
                        <text x="103" y={165 - h} textAnchor="middle" fill="#EF4444" className="font-mono text-[9px] font-bold">{statsBreakdown.p1.absent}</text>
                      </>
                    );
                  })()}

                  {/* Bars - Late */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p1.late / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="125" y={170 - h} width="16" height={h} rx="3" fill="#F59E0B" />
                        <text x="133" y={165 - h} textAnchor="middle" fill="#F59E0B" className="font-mono text-[9px] font-bold">{statsBreakdown.p1.late}</text>
                      </>
                    );
                  })()}
                </g>

                {/* Profile #2 (Right grouped block) */}
                <g>
                  {/* Label background */}
                  <rect x="220" y="185" width="130" height="24" rx="6" fill="currentColor" className="text-zinc-50/50 dark:text-zinc-950/20 border border-zinc-100" />
                  <text x="285" y="200" textAnchor="middle" fill="currentColor" className="text-zinc-650 dark:text-zinc-350 font-bold text-[9px] uppercase tracking-wider">
                    {profile2.name.split(" ")[0]} (ID#02)
                  </text>

                  {/* Bars - Present */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p2.present / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="235" y={170 - h} width="16" height={h} rx="3" fill="#10B981" />
                        <text x="243" y={165 - h} textAnchor="middle" fill="#10B981" className="font-mono text-[9px] font-bold">{statsBreakdown.p2.present}</text>
                      </>
                    );
                  })()}

                  {/* Bars - Absent */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p2.absent / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="265" y={170 - h} width="16" height={h} rx="3" fill="#EF4444" />
                        <text x="273" y={165 - h} textAnchor="middle" fill="#EF4444" className="font-mono text-[9px] font-bold">{statsBreakdown.p2.absent}</text>
                      </>
                    );
                  })()}

                  {/* Bars - Late */}
                  {(() => {
                    const h = maxTicks > 0 ? (statsBreakdown.p2.late / maxTicks) * 150 : 0;
                    return (
                      <>
                        <rect x="295" y={170 - h} width="16" height={h} rx="3" fill="#F59E0B" />
                        <text x="303" y={165 - h} textAnchor="middle" fill="#F59E0B" className="font-mono text-[9px] font-bold">{statsBreakdown.p2.late}</text>
                      </>
                    );
                  })()}
                </g>
              </svg>
            </div>
          </div>

          {/* Color ledger guides */}
          <div className="pt-3.5 mt-4 border-t border-zinc-100 dark:border-zinc-805 flex justify-center gap-6 text-[10px] font-mono uppercase text-zinc-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" />
              <span>Present Node</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block" />
              <span>Absent Node</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block" />
              <span>Late Node</span>
            </div>
          </div>
        </div>

      </div>

      {/* 4. MODAL POPUP FOR PROFILE REGISTRAR EDITING */}
      <AnimatePresence>
        {editingProfileId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 relative text-zinc-900 dark:text-zinc-100 font-sans"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider font-mono">Modifying Portrait Identity</h3>
                  <p className="text-4xs text-zinc-400 mt-0.5">Please populate the registrar descriptors below</p>
                </div>
                <button 
                  onClick={() => setEditingProfileId(null)} 
                  className="text-zinc-400 hover:text-zinc-650 font-bold p-1 italic text-lg"
                >
                  ×
                </button>
              </div>

              <form id="edit-portrait-registrations" onSubmit={handleSaveEdit} className="space-y-4">
                
                {/* Visual Avatar upload/URL input */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest block">Photo Resource (Upload or Paste Link)</label>
                  <div className="flex gap-3 items-center">
                    <div className="w-12 h-12 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-180 dark:border-zinc-800 overflow-hidden shrink-0 relative flex items-center justify-center">
                      {formPhoto ? (
                        <img src={formPhoto || null} alt="Upload preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-5 h-5 text-zinc-400" />
                      )}
                    </div>
                    <div className="grow space-y-2">
                      <input 
                        type="text"
                        value={formPhoto}
                        onChange={e => setFormPhoto(e.target.value)}
                        placeholder="Paste image Unsplash/Web link URL..."
                        className="w-full text-2xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-lg p-2 text-zinc-850 dark:text-zinc-100"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] text-zinc-450 italic">Or upload physical asset:</span>
                        <input 
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="text-[10px] text-zinc-500 font-mono file:mr-2 file:py-0.5 file:px-2 file:rounded file:border file:border-zinc-200 file:bg-zinc-50 file:text-[9px] file:font-mono file:cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest block">Human Registrant Name</label>
                  <input 
                    type="text" 
                    required 
                    value={formName} 
                    onChange={e => setFormName(e.target.value)}
                    placeholder="Full identity name"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-lg p-2.5 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest block">Contact Coordinates</label>
                  <input 
                    type="text" 
                    required 
                    value={formContact} 
                    onChange={e => setFormContact(e.target.value)}
                    placeholder="e.g. phone / email address"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-lg p-2.5 text-zinc-800 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest block">Studying Matrix</label>
                  <input 
                    type="text" 
                    required 
                    value={formStudying} 
                    onChange={e => setFormStudying(e.target.value)}
                    placeholder="Curriculum / Program details"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-lg p-2.5 text-zinc-800 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest block">Technical Skills (comma-divided pills)</label>
                  <textarea 
                    value={formSkills} 
                    onChange={e => setFormSkills(e.target.value)}
                    placeholder="e.g. PyTorch, Embedded C, ROS2"
                    rows={2}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-lg p-2.5 text-zinc-800 dark:text-zinc-100"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                  <button 
                    type="button" 
                    onClick={() => setEditingProfileId(null)}
                    className="text-2xs text-zinc-500 bg-zinc-50 border border-zinc-200 dark:bg-zinc-955 dark:border-zinc-800 dark:text-zinc-400 px-3.5 py-1.8 rounded-lg cursor-pointer font-medium"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="text-2xs text-white bg-indigo-600 hover:bg-indigo-500 font-semibold px-4.5 py-1.8 rounded-lg cursor-pointer shadow-xs transition"
                  >
                    Lock Identity
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
