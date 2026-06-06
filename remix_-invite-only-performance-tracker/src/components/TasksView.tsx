import React, { useState, useMemo } from "react";
import { TaskItem, User, UserRole, TaskComment } from "../types";
import { clientApi } from "../api";
import { 
  CheckSquare, Plus, Search, Calendar as CalendarIcon, List, LayoutGrid, 
  Trash2, MessageSquare, AlertTriangle, UserPlus, Check, X, Clock, HelpCircle, Flame
} from "lucide-react";
import { motion } from "motion/react";

interface TasksViewProps {
  currentUser: User;
  users: User[];
  tasks: TaskItem[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

type ViewMode = "list" | "kanban" | "calendar";

export default function TasksView({
  currentUser,
  users,
  tasks,
  onRefresh,
  onRefreshLogs
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAssignee, setSelectedAssignee] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");

  // Expanded task ID for discussion log
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState("");

  // Create Task Form Dialog
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPriority, setFormPriority] = useState<TaskItem["priority"]>("Medium");
  const [formDueDate, setFormDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [formAssigneeId, setFormAssigneeId] = useState("");
  const [formRecurring, setFormRecurring] = useState<TaskItem["recurringType"]>("None");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const todayStr = "2026-06-05"; // hardcoded base date from system variables for absolute scheduling matching

  // CRUD Actions
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setLoading(true);
    setError("");
    try {
      await clientApi.createTask({
        title: formTitle.trim(),
        description: formDesc.trim(),
        priority: formPriority,
        dueDate: formDueDate,
        assignedUserId: formAssigneeId || undefined,
        recurringType: formRecurring
      });

      setFormTitle("");
      setFormDesc("");
      setFormDueDate(new Date().toISOString().split("T")[0]);
      setFormAssigneeId("");
      setFormRecurring("None");
      setShowCreateModal(false);

      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to create task");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (task: TaskItem, currentStatus: TaskItem["status"]) => {
    const nextStates: Record<TaskItem["status"], TaskItem["status"]> = {
      "Pending": "In Progress",
      "In Progress": "Completed",
      "Completed": "Pending",
      "Cancelled": "Pending"
    };

    const next = nextStates[currentStatus] || "Pending";
    try {
      await clientApi.updateTask(task.id, {
        ...task,
        status: next
      });
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to alter task status");
    }
  };

  const handleSetStatus = async (task: TaskItem, next: TaskItem["status"]) => {
    try {
      await clientApi.updateTask(task.id, { ...task, status: next });
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed check change");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Do you want to delete this task?")) return;
    try {
      await clientApi.deleteTask(id);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to delete task");
    }
  };

  const handlePostComment = async (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    try {
      await clientApi.addTaskComment(taskId, commentInput.trim());
      setCommentInput("");
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed commenting");
    }
  };

  // Filter lists
  const filteredTasks = tasks.filter(t => {
    const matchAssignee = selectedAssignee === "all" || t.assignedUserId === selectedAssignee;
    const matchPriority = selectedPriority === "all" || t.priority === selectedPriority;
    const matchQuery = t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       t.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchAssignee && matchPriority && matchQuery;
  });

  // Calendar Day Calculation (June 2026 - June starts on Monday)
  // Let's draw June 2026 (1st June is a Monday. Total days is 30)
  const calendarDays = useMemo(() => {
    const days: { dayNumber: number; dateStr: string; items: TaskItem[] }[] = [];
    const year = 2026;
    const month = 6; // June
    
    for (let d = 1; d <= 30; d++) {
      const dayPad = String(d).padStart(2, "0");
      const dStr = `${year}-0${month}-${dayPad}`;
      const dayTasks = tasks.filter(t => t.dueDate === dStr);
      days.push({
        dayNumber: d,
        dateStr: dStr,
        items: dayTasks
      });
    }
    return days;
  }, [tasks]);

  return (
    <div id="tasks-todo-panel" className="space-y-6">
      
      {/* Upper header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            To-Do & Tasks Matrix
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Sprint planners with priority levels, assignment filters, automated alert indicators, and threaded commentary.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 hover:bg-indigo-550 text-white font-medium text-xs py-2 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors self-start md:self-auto font-sans"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Task Item</span>
        </button>
      </div>

      {error && (
        <div className="text-xs bg-red-50 dark:bg-red-955/20 border border-red-100 dark:border-red-900/30 p-2.5 rounded-lg text-red-755 dark:text-red-400">
          {error}
        </div>
      )}

      {/* VIEW SELECTORS, SEARCHS & FILTERS */}
      <div className="flex flex-col xl:flex-row gap-3 items-center justify-between">
        
        {/* Toggle selectors list, kanban, calendar */}
        <div className="flex gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg self-start xl:self-auto">
          {[
            { id: "list", label: "Classic List", icon: List },
            { id: "kanban", label: "Group Board", icon: LayoutGrid },
            { id: "calendar", label: "Schedule Grid", icon: CalendarIcon }
          ].map(view => (
            <button
              id={`tasks-view-mode-${view.id}`}
              key={view.id}
              onClick={() => setViewMode(view.id as any)}
              className={`text-xs px-3 py-1.5 rounded-md font-medium cursor-pointer transition-all flex items-center gap-1.5 ${viewMode === view.id ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-3xs' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`}
            >
              <view.icon className="w-3.5 h-3.5 shrink-0" />
              <span>{view.label}</span>
            </button>
          ))}
        </div>

        {/* Filters and search grids */}
        <div className="flex flex-col sm:flex-row items-center gap-2 w-full xl:w-auto font-sans">
          
          <div className="relative grow sm:wid-48 w-full">
            <Search className="w-4 h-4 absolute left-2.5 top-2 text-zinc-400 shrink-0" />
            <input
              id="tasks-search-bar"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full text-xs font-sans bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded pl-8 pr-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
            />
          </div>

          <select
            id="tasks- assignee-dropdown"
            value={selectedAssignee}
            onChange={e => setSelectedAssignee(e.target.value)}
            className="text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded px-2.5 py-1.5 text-zinc-800 dark:text-zinc-300 w-full sm:w-36 shrink-0"
          >
            <option value="all">All Assignees</option>
            {users.map(u => <option key={u.id} value={u.id}>@{u.username}</option>)}
          </select>

          <select
            id="tasks-priority-dropdown"
            value={selectedPriority}
            onChange={e => setSelectedPriority(e.target.value)}
            className="text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded px-2.5 py-1.5 text-zinc-800 dark:text-zinc-300 w-full sm:w-32 shrink-0"
          >
            <option value="all">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* MAIN LAYOUTS WRAPER */}

      {/* 1. CLASSIC LIST VIEW MODE */}
      {viewMode === "list" && (
        <div className="space-y-2.5">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-xl">
              <CheckSquare className="w-10 h-10 text-zinc-305 dark:text-zinc-650 mx-auto mb-2 shrink-0 animate-pulse" />
              <p className="text-sm font-medium text-zinc-755 dark:text-zinc-250">No sprint tasks located</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Refine descriptors, assignee selectors, or allocate a new task point.</p>
            </div>
          ) : (
            filteredTasks.map((task, idx) => {
              const isOverdue = task.status !== "Completed" && task.dueDate < todayStr;
              const isExpanded = expandedTaskId === task.id;

              return (
                <div 
                  id={`task-item-list-${idx}`}
                  key={task.id} 
                  className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-3xs hover:border-zinc-300 dark:hover:border-zinc-750 transition-all ${task.status === 'Completed' ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      
                      {/* Interactive check bubble */}
                      <button 
                        id={`task-check-toggle-list-${task.id}`}
                        onClick={() => handleToggleStatus(task, task.status)}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer hover:border-indigo-500 transition-colors ${
                          task.status === "Completed" ? "bg-emerald-500 border-emerald-550 text-white" : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950"
                        }`}
                      >
                        {task.status === "Completed" && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                      </button>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className={`text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight ${task.status === 'Completed' ? 'line-through text-zinc-400 dark:text-zinc-550' : ''}`}>
                            {task.title}
                          </h4>

                          <span className={`text-4xs font-mono px-1.5 py-0.2 rounded font-bold uppercase ${
                            task.priority === "High" ? "bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400 border border-red-100" :
                            task.priority === "Medium" ? "bg-yellow-50 text-yellow-700 dark:bg-yellow-950/20 dark:text-yellow-450 border border-yellow-101" :
                            "bg-gray-105 text-gray-700 dark:bg-zinc-800 dark:text-zinc-350"
                          }`}>
                            {task.priority}
                          </span>

                          {task.recurringType && task.recurringType !== "None" && (
                            <span className="text-4xs font-mono bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400 px-1.5 rounded uppercase font-bold tracking-wide">
                              ♻ {task.recurringType}
                            </span>
                          )}

                          {isOverdue && (
                            <span className="text-4xs font-mono bg-red-100 text-red-800 dark:bg-red-955/20 dark:text-red-400 px-1.5 rounded uppercase font-bold flex items-center gap-0.5 animate-pulse">
                              <Flame className="w-3 h-3 text-red-500 shrink-0" />
                              <span>OVERDUE ALERT</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans uppercase-first">
                          {task.description || "No description text provided."}
                        </p>
                      </div>
                    </div>

                    {/* Right corner info: assignees, due date */}
                    <div className="text-right text-3xs font-mono text-zinc-450 space-y-1.5 shrink-0 self-start md:self-auto">
                      <div className="flex items-center gap-1 justify-end font-bold text-zinc-700 dark:text-zinc-300">
                        <UserPlus className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>@{task.assignedUserName || "No Operator"}</span>
                      </div>

                      <div className="flex items-center gap-1 justify-end text-zinc-450">
                        <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>Due: {task.dueDate || "No deadline"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Comments collapsible tray */}
                  <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-850 flex items-center justify-between">
                    <button
                      onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                      className="text-2xs text-zinc-500 dark:text-zinc-400 hover:text-indigo-550 flex items-center gap-1 font-mono cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-405 shrink-0" />
                      <span>Operators Discussion Log ({task.comments?.length || 0})</span>
                    </button>

                    <button
                      id={`delete-task-btn-list-${task.id}`}
                      onClick={() => handleDelete(task.id)}
                      className="p-1 text-zinc-450 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded cursor-pointer transition-colors"
                      title="Erase Sprint Line"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>

                  {/* EXPANDED FEED */}
                  {isExpanded && (
                    <div id={`task-comments-feed-${task.id}`} className="mt-3.5 space-y-3 pt-3 border-t border-zinc-100/50 dark:border-zinc-850/40">
                      <div className="space-y-2.5 max-h-36 overflow-y-auto pr-1">
                        {(!task.comments || task.comments.length === 0) ? (
                          <p className="text-3xs font-mono italic text-zinc-450 pt-0.5">No comments recorded on this task line yet.</p>
                        ) : (
                          task.comments.map((cmt, cidx) => (
                            <div id={`comment-feed-item-${cidx}`} key={cmt.id} className="p-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850 rounded-lg text-2xs space-y-1">
                              <div className="flex items-center justify-between text-3xs font-mono text-zinc-450">
                                <span className="font-bold text-zinc-850 dark:text-zinc-300">@{cmt.userName}</span>
                                <span>{new Date(cmt.createdAt).toLocaleDateString()}</span>
                              </div>
                              <p className="text-zinc-700 dark:text-zinc-350">{cmt.content}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form id={`comment-task-form-${task.id}`} onSubmit={(e) => handlePostComment(e, task.id)} className="flex items-center gap-2">
                        <input 
                          type="text" 
                          value={commentInput}
                          onChange={e => setCommentInput(e.target.value)}
                          placeholder="Type notes memo..."
                          className="grow text-2xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                        />
                        <button type="submit" className="text-xs bg-indigo-500 hover:bg-indigo-600 font-sans text-white py-1 px-3.5 rounded cursor-pointer">Post</button>
                      </form>
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. GROUP KANBAN BOARD VIEW */}
      {viewMode === "kanban" && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start font-sans">
          {[
            { id: "Pending", title: "Pending Queue", bg: "bg-zinc-50 dark:bg-zinc-950/40 border-zinc-200 dark:border-zinc-800" },
            { id: "In Progress", title: "Active Build", bg: "bg-indigo-50/15 dark:bg-indigo-950/5 border-indigo-100/50 dark:border-indigo-900/10" },
            { id: "Completed", title: "Completed Node", bg: "bg-emerald-50/15 dark:bg-emerald-950/5 border-emerald-100/50 dark:border-emerald-900/10" },
            { id: "Cancelled", title: "Cancelled Log", bg: "bg-zinc-50/40 dark:bg-zinc-955/20 border-zinc-200/50 dark:border-zinc-850/50" }
          ].map(col => {
            const colTasks = filteredTasks.filter(t => t.status === col.id);

            return (
              <div 
                id={`kanban-col-${col.id}`}
                key={col.id} 
                className={`border rounded-xl p-4 flex flex-col gap-3 min-h-96 ${col.bg}`}
              >
                <div className="flex items-center justify-between border-b border-zinc-200/60 dark:border-zinc-800/60 pb-2">
                  <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-sans uppercase tracking-wider">{col.title}</h3>
                  <span className="text-3xs font-mono bg-zinc-200/60 dark:bg-zinc-800 px-2 py-0.5 rounded-full font-bold text-zinc-700 dark:text-zinc-300">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2 max-h-160 overflow-y-auto pr-1">
                  {colTasks.length === 0 ? (
                    <div className="text-center py-12 text-zinc-450 dark:text-zinc-550 border-2 border-dashed border-zinc-200/40 dark:border-zinc-800/40 rounded-lg text-4xs font-mono">
                      Empty Stack
                    </div>
                  ) : (
                    colTasks.map(task => (
                      <div 
                        id={`kanban-task-card-${task.id}`}
                        key={task.id}
                        className="bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-800 p-3.5 rounded-lg shadow-4xs space-y-3 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all select-none"
                      >
                        <div className="space-y-1">
                          <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-105 font-sans leading-snug">{task.title}</h4>
                          <p className="text-4xs text-zinc-500 dark:text-zinc-450 font-sans line-clamp-2">{task.description}</p>
                        </div>

                        <div className="flex items-center justify-between text-4xs font-mono text-zinc-450 border-t border-zinc-100 dark:border-zinc-850 pt-2.5">
                          <span className={`${task.priority === 'High' ? 'text-red-500 font-bold' : ''}`}>[{task.priority}]</span>
                          
                          {/* Operators quick avatars */}
                          <span className="font-bold text-zinc-755 dark:text-zinc-350 bg-zinc-100 dark:bg-zinc-800 px-1 py-0.2 rounded">@{task.assignedUserName || "None"}</span>
                        </div>

                        {/* Kanban workflow movements triggers */}
                        <div className="flex items-center gap-1 pt-1.5 justify-end">
                          <button onClick={() => handleDelete(task.id)} className="p-1 hover:bg-red-50 dark:hover:bg-red-950/20 text-red-500 rounded shrink-0 mr-auto transition-colors cursor-pointer" title="Erase"><Trash2 className="w-3 h-3" /></button>
                          
                          {col.id !== "Pending" && <button onClick={() => handleSetStatus(task, "Pending")} className="text-4xs font-mono uppercase bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 py-0.5 px-1.5 rounded select-none cursor-pointer">Pend</button>}
                          {col.id !== "In Progress" && <button onClick={() => handleSetStatus(task, "In Progress")} className="text-4xs font-mono uppercase bg-indigo-50 border border-indigo-100 dark:bg-indigo-950/20 dark:border-indigo-900/35 text-indigo-500 py-0.5 px-1.5 rounded select-none cursor-pointer">Work</button>}
                          {col.id !== "Completed" && <button onClick={() => handleSetStatus(task, "Completed")} className="text-4xs font-mono uppercase bg-emerald-50 border border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/35 text-emerald-500 py-0.5 px-1.5 rounded select-none cursor-pointer">Done</button>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. INTERACTIVE JUNE 2026 CALENDAR GRID */}
      {viewMode === "calendar" && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-3xs space-y-4 font-sans">
          
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans uppercase">June 2026 scheduling index</h3>
              <p className="text-xs text-zinc-500 font-sans">Click on days holding active sprint items to filter tasks due on those dates.</p>
            </div>
            <div className="text-xs font-mono font-bold bg-zinc-50 dark:bg-zinc-800 p-1.5 px-3 border border-zinc-200 dark:border-zinc-700 rounded text-zinc-755 dark:text-zinc-350">
              June 2026 Grid Overview
            </div>
          </div>

          {/* Week headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-3xs font-mono text-zinc-500 uppercase select-none font-bold">
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
            <div>Sun</div>
          </div>

          {/* Month Days Grid. Mon is June 1st, so we insert 0 offset padding. */}
          <div className="grid grid-cols-7 gap-1 pt-1 font-sans">
            {calendarDays.map(day => (
              <div 
                id={`calendar-day-box-${day.dayNumber}`}
                key={day.dayNumber} 
                className={`min-h-16 md:min-h-20 border border-zinc-100 dark:border-zinc-850 rounded-lg p-1.5 flex flex-col justify-between bg-zinc-50/25 dark:bg-zinc-950/10 hover:bg-zinc-100/50 dark:hover:bg-zinc-950/30 transition-all ${day.items.length > 0 ? 'border-indigo-400 dark:border-indigo-900/60' : ''}`}
                onClick={() => {
                  if (day.items.length > 0) {
                    setSearchQuery(day.dateStr); // Sets query text search filter so list views match this date instantly!
                    setViewMode("list");
                  }
                }}
              >
                <span className={`text-2xs font-mono font-bold ${day.items.length > 0 ? 'text-indigo-600 dark:text-indigo-400 font-black' : 'text-zinc-400'}`}>
                  {day.dayNumber}
                </span>

                <div className="space-y-1">
                  {day.items.map(item => (
                    <div id={`calendar-day-micro-task-${item.id}`} key={item.id} className="text-4xs font-mono p-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-755 dark:text-indigo-300 truncate max-w-full font-bold select-none" title={item.title}>
                      • {item.title}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATE MODAL POPUP */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-205 dark:border-zinc-800 rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-105 font-sans">Allocate New Sprint Node</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-zinc-400 hover:text-zinc-650 font-bold p-1">×</button>
            </div>

            <form id="task-created-inputs-grid" onSubmit={handleCreate} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Task Title</label>
                <input 
                  type="text" 
                  required 
                  value={formTitle} 
                  onChange={e => setFormTitle(e.target.value)}
                  placeholder="e.g. Draft Elliptic Timing attack vectors"
                  className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-105"
                />
              </div>

              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase">Core Description/Criteria</label>
                <textarea 
                  value={formDesc} 
                  onChange={e => setFormDesc(e.target.value)}
                  placeholder="Details definition, expectations or notes..."
                  rows={2}
                  className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-105"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase">Priority</label>
                  <select 
                    id="new-task-priority"
                    value={formPriority} 
                    onChange={e => setFormPriority(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-855 dark:text-zinc-105"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase">Due Date</label>
                  <input 
                    type="date" 
                    value={formDueDate} 
                    onChange={e => setFormDueDate(e.target.value)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-855 dark:text-zinc-105"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase">Assign Operator</label>
                  <select 
                    id="new-task-assignee"
                    value={formAssigneeId} 
                    onChange={e => setFormAssigneeId(e.target.value)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-855 dark:text-zinc-105"
                  >
                    <option value="">Unassigned</option>
                    {users.map(u => <option key={u.id} value={u.id}>@{u.username} ({u.name})</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase">Recurrence (Simulated)</label>
                  <select 
                    id="new-task-recurring"
                    value={formRecurring} 
                    onChange={e => setFormRecurring(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-202 dark:border-zinc-805 rounded px-2.5 py-2 text-zinc-855 dark:text-zinc-105"
                  >
                    <option value="None">None</option>
                    <option value="Daily">Daily</option>
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-xs text-zinc-650 bg-zinc-50 border border-zinc-202 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-400 px-3.5 py-2 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 px-4.5 py-2 rounded-lg cursor-pointer font-semibold shadow-xs"
                >
                  {loading ? "Allocating..." : "Launch Sprint Item"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
}
