import React, { useState } from "react";
import { Project, User, UserRole, DocumentVaultItem } from "../types";
import { clientApi } from "../api";
import { 
  Folder, Calendar, CheckCircle, Tag, Plus, Search, 
  Trash2, MessageSquare, Sliders, ChevronDown, ChevronUp, AlertCircle,
  Eye, Download, ExternalLink, FileText, File, X, Info
} from "lucide-react";
import { motion } from "motion/react";

interface ProjectsViewProps {
  currentUser: User;
  projects: Project[];
  documents: DocumentVaultItem[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

export default function ProjectsView({
  currentUser,
  projects,
  documents,
  onRefresh,
  onRefreshLogs
}: ProjectsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | "academic" | "experimental">("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Expanded project ID for comment panel toggle
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");

  // Create Project Form
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<"academic" | "experimental">("academic");
  const [formDesc, setFormDesc] = useState("");
  const [formStatus, setFormStatus] = useState<Project["status"]>("Planned");
  const [formPriority, setFormPriority] = useState<Project["priority"]>("Medium");
  const [formStartDate, setFormStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [formEndDate, setFormEndDate] = useState("");
  const [formSkills, setFormSkills] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formProgress, setFormProgress] = useState(0);

  // Edit inline progress state
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [progressValue, setProgressValue] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Premium Preview and Drag/Drop States
  const [previewDoc, setPreviewDoc] = useState<DocumentVaultItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>("");
  const [pdfPreviewMode, setPdfPreviewMode] = useState<"visual" | "embed">("visual");

  React.useEffect(() => {
    if (previewDoc && previewDoc.downloadLink) {
      setPdfPreviewMode("visual");
      if (previewDoc.downloadLink.startsWith("data:")) {
        try {
          const parts = previewDoc.downloadLink.split(";base64,");
          if (parts.length === 2) {
            const mimeString = parts[0].split(":")[1];
            const byteString = atob(parts[1]);
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeString });
            const url = URL.createObjectURL(blob);
            setPreviewBlobUrl(url);
            return () => {
              URL.revokeObjectURL(url);
            };
          }
        } catch (e) {
          console.error("Error creating blob URL for preview:", e);
          setPreviewBlobUrl(previewDoc.downloadLink);
        }
      }
      setPreviewBlobUrl(previewDoc.downloadLink);
    } else {
      setPreviewBlobUrl("");
    }
  }, [previewDoc]);

  const [dragActiveProjId, setDragActiveProjId] = useState<string | null>(null);

  // CRUD Actions
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setError("");
    setLoading(true);
    
    try {
      const skillsArray = formSkills.split(",").map(s => s.trim()).filter(Boolean);
      await clientApi.createProject({
        name: formName.trim(),
        category: formCategory,
        description: formDesc.trim(),
        status: formStatus,
        priority: formPriority,
        startDate: formStartDate,
        endDate: formEndDate,
        skillsUsed: skillsArray,
        notes: formNotes.trim(),
        progressPercentage: Number(formProgress)
      });
      
      // Clean form fields
      setFormName("");
      setFormDesc("");
      setFormEndDate("");
      setFormSkills("");
      setFormNotes("");
      setFormProgress(0);
      setShowCreateModal(false);
      
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to create project");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you absolutely sure you want to permanently delete this project?")) return;
    setError("");
    try {
      await clientApi.deleteProject(id);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to delete project");
    }
  };

  const handleUpdateProgress = async (project: Project) => {
    try {
      await clientApi.updateProject(project.id, {
        ...project,
        progressPercentage: progressValue,
        status: progressValue === 100 ? "Completed" : project.status
      });
      setEditingProgressId(null);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to save progress adjustment");
    }
  };

  const handleToggleStatus = async (project: Project, newStatus: Project["status"]) => {
    try {
      await clientApi.updateProject(project.id, {
        ...project,
        status: newStatus,
        progressPercentage: newStatus === "Completed" ? 100 : project.progressPercentage
      });
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to change status");
    }
  };

  const handleAddComment = async (e: React.FormEvent, projectId: string) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setError("");
    try {
      await clientApi.addProjectComment(projectId, commentText.trim());
      setCommentText("");
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to add comment");
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>, projectName: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = typeof reader.result === "string" ? reader.result : "data:text/plain;charset=utf-8,";
        
        await clientApi.createDocument({
          name: file.name,
          category: `Project: ${projectName}`,
          folderPath: "root",
          authorizedRole: UserRole.MEMBER,
          currentVersion: "1.0.0",
          fileSize: (file.size / 1024).toFixed(0) + " KB",
          downloadLink: base64Data,
          notes: `Project resource uploaded directly from Project Vault card on ${new Date().toLocaleDateString()}`,
          versions: [{
            version: "1.0.0",
            updatedBy: currentUser.username,
            updatedAt: new Date().toISOString(),
            notes: "Original upload package allocation"
          }]
        });

        onRefresh();
        onRefreshLogs();
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError(err.message || "Critical error reading and lodging file bounds.");
    } finally {
      if (e.target) e.target.value = ""; // Clear input for future uploads
      setLoading(false);
    }
  };

  // Drag and drop setup
  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveProjId(id);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveProjId(null);
  };

  const handleDrop = async (e: React.DragEvent, projectName: string, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveProjId(null);
    
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    
    setLoading(true);
    setError("");
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = typeof reader.result === "string" ? reader.result : "data:text/plain;charset=utf-8,";
        
        await clientApi.createDocument({
          name: file.name,
          category: `Project: ${projectName}`,
          folderPath: "root",
          authorizedRole: UserRole.MEMBER,
          currentVersion: "1.0.0",
          fileSize: (file.size / 1024).toFixed(0) + " KB",
          downloadLink: base64Data,
          notes: `Project resource dropped directly into drag zone on ${new Date().toLocaleDateString()}`,
          versions: [{
            version: "1.0.0",
            updatedBy: currentUser.username,
            updatedAt: new Date().toISOString(),
            notes: "Original drop-zone package allocation"
          }]
        });

        onRefresh();
        onRefreshLogs();
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError(err.message || "Critical error reading and lodging dropped file bounds.");
    } finally {
      setLoading(false);
    }
  };

  // Base64 robust decoder helper
  const getDecodedText = (downloadLink: string): string => {
    try {
      if (!downloadLink) return "";
      if (downloadLink.startsWith("data:text/plain;charset=utf-8,")) {
        return decodeURIComponent(downloadLink.substring("data:text/plain;charset=utf-8,".length));
      }
      if (downloadLink.startsWith("data:") && downloadLink.includes(";base64,")) {
        const parts = downloadLink.split(";base64,");
        if (parts.length === 2) {
          const raw = atob(parts[1]);
          return raw;
        }
      }
      if (downloadLink.startsWith("data:")) {
        const parts = downloadLink.split(",");
        if (parts.length === 2) {
          return decodeURIComponent(parts[1]);
        }
      }
      return "";
    } catch (e) {
      return "Hex-shielded or complex binary document format. Download to read.";
    }
  };

  // Filter list
  const filteredProjects = projects.filter(proj => {
    const matchCat = selectedCategory === "all" || proj.category === selectedCategory;
    const matchStatus = selectedStatus === "all" || proj.status === selectedStatus;
    const matchQuery = proj.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                       proj.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchStatus && matchQuery;
  });

  return (
    <div id="projects-tab" className="space-y-6">
      {/* Header and Add triggering button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Group Projects Vault
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Secure tracking of Academic research works and Experimental side ideas.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs py-2 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Project Node</span>
        </button>
      </div>

      {error && (
        <div className="text-xs bg-red-50 dark:bg-red-950/25 border border-red-100 dark:border-red-900/30 p-3 rounded-lg text-red-700 dark:text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* FILTER BUTTONS & SEARCH BAR */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
        
        {/* Category triggers */}
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg self-start md:self-auto">
          {[
            { id: "all", label: "All Sectors" },
            { id: "academic", label: "Academic Works" },
            { id: "experimental", label: "Experiments" }
          ].map(tab => (
            <button
              id={`project-category-filter-${tab.id}`}
              key={tab.id}
              onClick={() => setSelectedCategory(tab.id as any)}
              className={`text-xs px-3.5 py-1.5 rounded-md font-medium cursor-pointer transition-all ${selectedCategory === tab.id ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-3xs' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Status search and selection switcher */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            id="project-status-picker"
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2 py-1.5 text-zinc-755 dark:text-zinc-300"
          >
            <option value="all">All States</option>
            <option value="Planned">Planned</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
            <option value="Archived">Archived</option>
          </select>

          <div className="relative grow md:grow-0">
            <Search className="w-4 h-4 absolute left-2.5 top-2 text-zinc-400 shrink-0" />
            <input
              id="project-search-bar"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search project hash codes..."
              className="w-full md:w-48 pl-8 pr-3 py-1.5 text-xs font-sans bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
            />
          </div>
        </div>
      </div>

      {/* RENDER PROJECTS GRID CARD */}
      {filteredProjects.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-205 dark:border-zinc-800 rounded-xl">
          <Folder className="w-10 h-10 text-zinc-300 dark:text-zinc-650 mx-auto mb-2 shrink-0 animate-pulse" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No projects located</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Refine filters, search queries, or provision a new project above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((proj, idx) => {
            const isExpanded = expandedProjectId === proj.id;
            
            return (
              <div 
                id={`project-item-${idx}`}
                key={proj.id} 
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-xl shadow-3xs flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition-all hover:shadow-xs"
              >
                <div>
                  {/* Category + Priority Row */}
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-3xs font-mono font-bold uppercase px-2 py-0.5 rounded border ${proj.category === 'academic' ? 'bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border-blue-105' : 'bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 border-purple-105'}`}>
                      {proj.category}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full inline-block ${proj.priority === 'High' ? 'bg-red-500' : proj.priority === 'Medium' ? 'bg-yellow-500' : 'bg-gray-400'}`} />
                      <span className="text-3xs font-mono text-zinc-450 uppercase">{proj.priority} Priority</span>
                    </div>
                  </div>

                  {/* Name and Description */}
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight">
                    {proj.name}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans mt-1.5 line-clamp-3">
                    {proj.description || "Details shielded. This node has no custom description information."}
                  </p>

                  {/* Inline project notes tag */}
                  {proj.notes && (
                    <div className="mt-3 p-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/50 dark:border-zinc-800/40 rounded text-3xs font-mono text-zinc-600 dark:text-zinc-400 truncate">
                      <span className="font-bold uppercase text-indigo-500 mr-1 opacity-90">Note:</span> {proj.notes}
                    </div>
                  )}

                  {/* Skills Tag arrays */}
                  {proj.skillsUsed && proj.skillsUsed.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {proj.skillsUsed.map(sk => (
                        <span key={sk} className="text-4xs font-mono bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-600 dark:text-zinc-350">{sk}</span>
                      ))}
                    </div>
                  )}

                  {/* Project Assets Vault Attachments Segment with Drag & Drop */}
                  <div 
                    className={`mt-4 pt-3 border-t border-dashed rounded-lg p-2.5 transition-all duration-200 space-y-2 font-sans text-2xs ${
                      dragActiveProjId === proj.id 
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-xs scale-[1.01]' 
                        : 'border-zinc-150 dark:border-zinc-800/80 bg-transparent'
                    }`}
                    onDragOver={(e) => handleDragOver(e, proj.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, proj.name, proj.id)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-bold text-zinc-400 uppercase tracking-wider block">
                        {dragActiveProjId === proj.id ? '✨ Drop Files Now' : 'Project Assets Vault'}
                      </span>
                      
                      {/* Upload action button inline */}
                      <label className="text-[9px] text-indigo-600 dark:text-indigo-400 hover:text-white dark:hover:text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 border border-indigo-200 dark:border-indigo-800 hover:border-transparent px-2 py-0.5 rounded cursor-pointer font-bold transition font-mono uppercase tracking-wider select-none shrink-0">
                        <span>+ Drag/Upload File</span>
                        <input 
                          type="file" 
                          className="hidden" 
                          onChange={(e) => handleUploadFile(e, proj.name)} 
                        />
                      </label>
                    </div>

                    {/* Find documents categorized under this project */}
                    {(() => {
                      const matchingDocs = documents.filter(doc => doc.category === `Project: ${proj.name}`);
                      if (matchingDocs.length === 0) {
                        return (
                          <div className="text-center py-2 border border-dashed border-zinc-200 dark:border-zinc-850 rounded-md">
                            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono italic">
                              {dragActiveProjId === proj.id ? 'Ready for drops!' : 'No related files or PDFs locked to this project yet.'}
                            </p>
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                          {matchingDocs.map(doc => (
                            <div key={doc.id} className="flex items-center justify-between p-1.5 bg-zinc-50/50 dark:bg-zinc-950/40 border border-zinc-100 dark:border-zinc-855 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition">
                              <span className="text-[10px] truncate max-w-[150px] dark:text-zinc-300 font-medium" title={doc.name}>
                                📄 {doc.name}
                              </span>
                              <div className="flex items-center gap-2 font-mono text-[8px] shrink-0">
                                <span className="text-zinc-400">{doc.fileSize}</span>
                                
                                {/* VIEW BUTTON */}
                                <button
                                  type="button"
                                  onClick={() => setPreviewDoc(doc)}
                                  className="text-emerald-600 dark:text-emerald-400 hover:underline font-extrabold cursor-pointer flex items-center gap-0.5"
                                  title="View and preview file inline"
                                >
                                  <Eye className="w-3 h-3 text-emerald-500 shrink-0" />
                                  <span>View</span>
                                </button>
                                
                                <span>|</span>

                                <a 
                                  href={doc.downloadLink} 
                                  download={doc.name}
                                  className="text-indigo-600 dark:text-indigo-400 hover:underline font-extrabold cursor-pointer"
                                  referrerPolicy="no-referrer"
                                >
                                  Download
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* BOTTOM PERFORMANCE SEGMENTS */}
                <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-850 space-y-4">
                  {/* Progress Line */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-2xs font-mono">
                      <span className="text-zinc-500">Progress Tracker:</span>
                      {editingProgressId === proj.id ? (
                        <div className="flex items-center gap-1">
                          <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            value={progressValue} 
                            onChange={e => setProgressValue(Number(e.target.value))}
                            className="w-20 accent-indigo-500"
                          />
                          <button onClick={() => handleUpdateProgress(proj)} className="text-3xs text-emerald-500 font-bold px-1 select-none">Save</button>
                          <button onClick={() => setEditingProgressId(null)} className="text-3xs text-red-500 font-bold px-1 select-none">×</button>
                        </div>
                      ) : (
                        <button 
                          onClick={() => { setEditingProgressId(proj.id); setProgressValue(proj.progressPercentage); }}
                          className="text-zinc-800 dark:text-zinc-200 font-bold hover:underline"
                        >
                          {proj.progressPercentage}% edit
                        </button>
                      )}
                    </div>

                    <div className="w-full bg-zinc-100 dark:bg-zinc-850 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${proj.status === "Completed" ? "bg-emerald-500" : "bg-indigo-500"}`}
                        style={{ width: `${proj.progressPercentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Dates + Status drop triggers */}
                  <div className="flex items-center justify-between text-3xs font-mono text-zinc-450 dark:text-zinc-400">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span>{proj.startDate || "N/A"} to {proj.endDate || "Ongoing"}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        id={`project-item-status-change-${proj.id}`}
                        value={proj.status}
                        onChange={e => handleToggleStatus(proj, e.target.value as any)}
                        className="font-sans font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-755 dark:text-zinc-200 border-none rounded p-1"
                      >
                        <option value="Planned">Planned</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="On Hold">On Hold</option>
                        <option value="Archived">Archived</option>
                      </select>

                      {(currentUser.role === UserRole.ADMIN || proj.authorId === currentUser.id) && (
                        <button 
                          id={`delete-project-${proj.id}`}
                          onClick={() => handleDelete(proj.id)} 
                          className="p-1 px-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded cursor-pointer shrink-0 ml-1.5"
                          title="Purge Node"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* COMMENTS TOGGLES BAR */}
                  <div className="pt-2 border-t border-zinc-100/55 dark:border-zinc-850/50">
                    <button
                      onClick={() => setExpandedProjectId(isExpanded ? null : proj.id)}
                      className="w-full flex items-center justify-between text-xs text-indigo-500 hover:text-indigo-600 font-mono"
                    >
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span> teambuild discussion ({proj.comments?.length || 0})</span>
                      </span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                    </button>

                    {/* EXPANDED FEED */}
                    {isExpanded && (
                      <div className="space-y-3 pt-3">
                        <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
                          {(!proj.comments || proj.comments.length === 0) ? (
                            <p className="text-3xs text-zinc-450 dark:text-zinc-500 italic font-mono pt-1">No custom messages written on this project line yet.</p>
                          ) : (
                            proj.comments.map((cmt, cidx) => (
                              <div id={`comment-item-${cidx}`} key={cmt.id} className="p-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850 rounded-lg text-2xs space-y-1">
                                <div className="flex items-center justify-between text-3xs font-mono text-zinc-450">
                                  <span className="font-bold text-zinc-700 dark:text-zinc-300">@{cmt.userName}</span>
                                  <span>{new Date(cmt.createdAt).toLocaleDateString()}</span>
                                </div>
                                <p className="text-zinc-650 dark:text-zinc-350">{cmt.content}</p>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Send box */}
                        <form id={`comment-for-${proj.id}`} onSubmit={(e) => handleAddComment(e, proj.id)} className="flex items-center gap-1.5">
                          <input 
                            type="text" 
                            value={commentText} 
                            onChange={e => setCommentText(e.target.value)}
                            placeholder="Add memo logs..."
                            className="w-full text-2xs font-sans bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-200"
                          />
                          <button type="submit" className="text-xs bg-indigo-500 hover:bg-indigo-600 text-white p-1 px-3.5 rounded cursor-pointer">Post</button>
                        </form>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL DIALOG POPUP */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-lg w-full max-h-screen overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Sieve New Project Node</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-zinc-400 hover:text-zinc-600 font-bold p-1">×</button>
            </div>

            <form id="project-creation-modal-form" onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Project Name</label>
                  <input 
                    type="text" 
                    required 
                    value={formName} 
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Cryptographic IMU Shield"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Category Domain</label>
                  <select 
                    id="new-project-category"
                    value={formCategory} 
                    onChange={e => setFormCategory(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  >
                    <option value="academic">Academic Works</option>
                    <option value="experimental">Experimental Build</option>
                  </select>
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Priority Index</label>
                  <select 
                    id="new-project-priority"
                    value={formPriority} 
                    onChange={e => setFormPriority(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Core Description</label>
                  <textarea 
                    value={formDesc} 
                    onChange={e => setFormDesc(e.target.value)}
                    placeholder="Provide description outlining thesis targets or structural parameters..."
                    rows={2}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Start Date</label>
                  <input 
                    type="date" 
                    value={formStartDate} 
                    onChange={e => setFormStartDate(e.target.value)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Expected End</label>
                  <input 
                    type="date" 
                    value={formEndDate} 
                    onChange={e => setFormEndDate(e.target.value)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Initial Progress (slider pct)</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={formProgress} 
                      onChange={e => setFormProgress(Number(e.target.value))}
                      className="grow accent-indigo-500"
                    />
                    <span className="text-xs font-mono w-8 text-right font-bold">{formProgress}%</span>
                  </div>
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Technologies (comma divided)</label>
                  <input 
                    type="text" 
                    value={formSkills} 
                    onChange={e => setFormSkills(e.target.value)}
                    placeholder="e.g. ESP32, C++, Logic Analyzers"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Safety & Storage Notes</label>
                  <input 
                    type="text" 
                    value={formNotes} 
                    onChange={e => setFormNotes(e.target.value)}
                    placeholder="Specify physical workshop drawer codes or safety bounds..."
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-xs text-zinc-650 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 px-3 py-2 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 font-sans font-semibold px-4.5 py-2 rounded-lg cursor-pointer shadow-xs"
                >
                  {loading ? "Allocating..." : "Create Node"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* DETAILED INTERACTIVE FILE PREVIEW MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-50 p-4 transition-all duration-300">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-805 rounded-2xl max-w-5xl w-full h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Header portion */}
            <div className="flex items-center justify-between p-4 px-6 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg text-indigo-600 dark:text-indigo-400">
                  <FileText className="w-5 h-5 shrink-0" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight truncate max-w-sm md:max-w-md" title={previewDoc.name}>
                    {previewDoc.name}
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 uppercase block tracking-wider">
                    {previewDoc.category} &bull; {previewDoc.fileSize || "Size unrecorded"}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setPreviewDoc(null)}
                className="p-2 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:scale-105 active:scale-95 transition"
                title="Close Preview Window"
              >
                <X className="w-5 h-5 shrink-0" />
              </button>
            </div>

            {/* Central layout: Left viewport panel (70%), Right detailed specifications (30%) */}
            <div className="grow flex flex-col lg:flex-row overflow-hidden">
              
              {/* Left Viewport Pane */}
              <div className="w-full lg:w-[65%] p-6 bg-zinc-100/40 dark:bg-zinc-950/20 border-r border-zinc-100 dark:border-zinc-850 flex flex-col justify-between overflow-y-auto min-h-0">
                <div className="grow flex items-center justify-center min-h-[300px]">
                  {(() => {
                    const nameLower = previewDoc.name.toLowerCase();
                    const isPDF = nameLower.endsWith(".pdf") || previewDoc.downloadLink.startsWith("data:application/pdf");
                    const isImage = nameLower.endsWith(".png") || nameLower.endsWith(".jpg") || nameLower.endsWith(".jpeg") || nameLower.endsWith(".gif") || nameLower.endsWith(".svg") || nameLower.endsWith(".webp") || previewDoc.downloadLink.startsWith("data:image");
                    const isText = nameLower.endsWith(".txt") || nameLower.endsWith(".json") || nameLower.endsWith(".js") || nameLower.endsWith(".ts") || nameLower.endsWith(".tsx") || nameLower.endsWith(".md") || nameLower.endsWith(".csv") || previewDoc.downloadLink.startsWith("data:text/plain");

                    if (isPDF) {
                      return (
                        <div className="w-full h-full flex flex-col gap-4 text-left">
                          {/* Viewer Mode Tabs with premium pill styling */}
                          <div className="flex bg-zinc-150 dark:bg-zinc-800 p-0.5 rounded-lg w-max select-none font-sans border border-zinc-200/50 dark:border-zinc-700/50 self-start">
                            <button
                              type="button"
                              onClick={() => setPdfPreviewMode("visual")}
                              className={`px-3 py-1.5 text-[11px] font-semibold rounded-md transition-all duration-200 ${
                                pdfPreviewMode === "visual"
                                  ? "bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-300 shadow-xs"
                                  : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                              }`}
                            >
                              🖥️ Visual Workspace
                            </button>
                            <button
                              type="button"
                              onClick={() => setPdfPreviewMode("embed")}
                              className={`px-3 py-1.5 text-[11px] font-semibold rounded-md transition-all duration-200 ${
                                pdfPreviewMode === "embed"
                                  ? "bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-300 shadow-xs"
                                  : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-250"
                              }`}
                            >
                              📝 Native Embedded Frame
                            </button>
                          </div>

                          {pdfPreviewMode === "visual" ? (
                            <div className="grow w-full bg-zinc-900 border border-zinc-800 rounded-xl p-6 md:p-8 flex flex-col items-center justify-center text-center relative overflow-hidden group min-h-[400px]">
                              {/* Glowing visual backdrop */}
                              <div className="absolute inset-0 bg-linear-to-b from-indigo-500/5 to-transparent pointer-events-none" />
                              
                              <div className="relative z-10 space-y-5 max-w-md">
                                <div className="w-20 h-20 bg-linear-to-tr from-amber-500 to-amber-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-lg scale-100 group-hover:scale-105 transition-transform duration-300">
                                  <FileText className="w-10 h-10 shrink-0" />
                                </div>
                                
                                <div className="space-y-1.5">
                                  <h4 className="text-base font-bold text-zinc-100 font-sans tracking-tight">{previewDoc.name}</h4>
                                  <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider bg-zinc-800/80 px-2.5 py-1 rounded-full border border-zinc-700/55 inline-block">
                                    {previewDoc.category} &bull; {previewDoc.fileSize}
                                  </p>
                                </div>

                                <p className="text-xs text-zinc-400 font-sans leading-relaxed">
                                  Your browser blocks direct PDF viewing inside sandboxed iframe views. Open the document in a top-level native page to view, search, and parse with full fidelity.
                                </p>

                                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                                  <a
                                    href={previewBlobUrl || previewDoc.downloadLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full sm:w-auto bg-zinc-800 hover:bg-zinc-750 text-zinc-150 hover:text-white font-semibold px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 transition border border-zinc-700/50 hover:border-zinc-600 shadow-sm text-xs cursor-pointer active:scale-95"
                                  >
                                    <ExternalLink className="w-4 h-4 text-zinc-400 animate-pulse" />
                                    <span>Open Native Tab Reader</span>
                                  </a>
                                  <a
                                    href={previewBlobUrl || previewDoc.downloadLink}
                                    download={previewDoc.name}
                                    className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 transition shadow-sm text-xs cursor-pointer active:scale-95"
                                  >
                                    <Download className="w-4 h-4" />
                                    <span>Download PDF File</span>
                                  </a>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="grow w-full bg-zinc-950 rounded-xl overflow-hidden shadow-inner relative min-h-[400px]">
                              <object
                                data={previewBlobUrl || undefined}
                                type="application/pdf"
                                className="w-full h-full"
                              >
                                <iframe
                                  src={previewBlobUrl ? `${previewBlobUrl}#toolbar=0` : undefined}
                                  className="w-full h-full border-none"
                                  title="Secure Sandbox PDF Viewer Frame"
                                  referrerPolicy="no-referrer"
                                />
                              </object>
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (isImage) {
                      return (
                        <div className="text-center p-2">
                          <img
                            src={previewBlobUrl || null}
                            alt={previewDoc.name}
                            className="max-w-full max-h-[450px] mx-auto rounded-xl shadow-md border border-zinc-200 dark:border-zinc-800 object-contain bg-zinc-50 dark:bg-zinc-900"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      );
                    }

                    if (isText) {
                      const decoded = getDecodedText(previewDoc.downloadLink);
                      return (
                        <div className="w-full h-full flex flex-col">
                          <div className="text-3xs uppercase font-bold font-mono text-zinc-400 tracking-wider mb-2 select-none flex items-center gap-1.5">
                            <span>📄 Source Content Inspector</span>
                          </div>
                          <pre className="grow font-mono text-xs p-4 bg-zinc-900 border border-zinc-800 rounded-xl overflow-auto text-zinc-200 whitespace-pre-wrap max-h-[420px] text-left leading-relaxed shadow-inner">
                            {decoded || "// Empty or unreadable text payload recorded on this document node."}
                          </pre>
                        </div>
                      );
                    }

                    // Fallback visual panel representing non-renderable binaries
                    return (
                      <div className="text-center space-y-4 max-w-sm">
                        <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-505 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs animate-bounce">
                          <File className="w-8 h-8 shrink-0" />
                        </div>
                        <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 font-sans">Shielded Document Payload</h4>
                        <p className="text-xs text-zinc-500 font-sans">
                          This is a compiled document package ({nameLower.split('.').pop()?.toUpperCase() || 'BINARY'}) with security hashes. Click below to securely sift and download the decrypted payload to your local terminal workspace.
                        </p>
                      </div>
                    );
                  })()}
                </div>

                {/* Open in new tab fallback option at bottom if needed for full reading */}
                <div className="mt-4 pt-3 border-t border-zinc-150 dark:border-zinc-850 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-zinc-500 font-mono text-3xs">Preview Vault Node Mode</span>
                  <div className="flex items-center gap-2">
                    <a
                      href={previewBlobUrl || previewDoc.downloadLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium px-4 py-1.5 rounded-lg flex items-center gap-1.5 transition active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>Open in New Tab</span>
                    </a>
                    <a
                      href={previewBlobUrl || previewDoc.downloadLink}
                      download={previewDoc.name}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-1.5 rounded-lg flex items-center gap-1.5 transition shadow-xs active:scale-95"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Secure Download</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Specifications Pane */}
              <div className="w-full lg:w-[35%] p-6 flex flex-col justify-between overflow-y-auto space-y-6">
                
                {/* 1. Node Metadata Card */}
                <div className="space-y-3.5">
                  <span className="text-4xs font-mono font-bold text-zinc-400 tracking-wider uppercase block select-none">Secure Node Specifications</span>
                  
                  <div className="p-4 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/60 dark:border-zinc-850 rounded-xl space-y-2.5 font-sans">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500 font-mono text-3xs">Assigned Directory:</span>
                      <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-mono text-4xs font-bold px-2 py-0.5 rounded border border-zinc-200/50 dark:border-zinc-755">/root/{previewDoc.folderPath || ""}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500 font-mono text-3xs">Authorization Cleared:</span>
                      <span className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-mono text-4xs font-bold px-2 py-0.5 rounded border border-emerald-100/50">
                        {previewDoc.authorizedRole || "MEMBER"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500 font-mono text-3xs font-medium">Node Version Tag:</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-mono font-extrabold text-2xs bg-indigo-50 dark:bg-indigo-950/25 p-0.5 px-2 rounded-md">v{previewDoc.currentVersion || "1.0.0"}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs border-t border-zinc-100 dark:border-zinc-850 pt-2 text-3xs text-zinc-450 font-mono leading-none">
                      <span>Pushed On:</span>
                      <span>{previewDoc.createdAt ? new Date(previewDoc.createdAt).toLocaleString() : "Date unavailable"}</span>
                    </div>
                  </div>
                </div>

                {/* 2. File Notes & Annotations Block */}
                {previewDoc.notes && (
                  <div className="space-y-2 font-sans">
                    <span className="text-4xs font-mono font-bold text-zinc-400 tracking-wider uppercase block select-none">Workshop Telemetry Annotations</span>
                    <div className="bg-amber-50/40 dark:bg-amber-950/10 border border-amber-100/60 dark:border-amber-900/20 p-3 rounded-lg text-xs text-zinc-600 dark:text-zinc-350 italic leading-relaxed">
                      {previewDoc.notes}
                    </div>
                  </div>
                )}

                {/* 3. Version Changelog Ledger Panel */}
                <div className="space-y-2 font-sans grow min-h-0 flex flex-col justify-end">
                  <span className="text-4xs font-mono font-bold text-zinc-400 tracking-wider uppercase block select-none">Incremental Version Control Ledger</span>
                  <div className="grow max-h-40 overflow-y-auto space-y-2 font-mono text-4xs bg-zinc-50/50 dark:bg-zinc-950/10 border border-zinc-100 dark:border-zinc-850 p-3 rounded-xl min-h-[100px]">
                    {!previewDoc.versions || previewDoc.versions.length === 0 ? (
                      <p className="text-zinc-400 italic text-center py-6">No historical records audited on this item.</p>
                    ) : (
                      previewDoc.versions.map((vs, vi) => (
                        <div key={vi} className="flex items-start justify-between border-b border-zinc-100/50 dark:border-zinc-900/40 pb-2 mb-2 last:border-none last:pb-0 last:mb-0">
                          <div className="space-y-0.5">
                            <span className="text-zinc-800 dark:text-zinc-200 font-bold">revision tag: {vs.version}</span>
                            <p className="text-zinc-500 italic text-[9px] font-sans leading-normal">{vs.notes}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-zinc-400 dark:text-zinc-500">@{vs.updatedBy}</span>
                            <p className="text-[8px] text-zinc-400">{vs.updatedAt ? new Date(vs.updatedAt).toLocaleDateString() : "Present"}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

            </div>

          </motion.div>
        </div>
      )}

    </div>
  );
}
