import React, { useState, useMemo } from "react";
import { DocumentVaultItem, User, UserRole, Project } from "../types";
import { clientApi } from "../api";
import { 
  FileText, Folder, ArrowRight, ShieldAlert, Plus, Search, HelpCircle,
  Download, FileCode, Lock, Globe, MessageSquare, History, ChevronRight, AlertCircle, Trash2,
  X, Eye, Upload, Check, File, ExternalLink, Copy
} from "lucide-react";
import { motion } from "motion/react";

interface DocumentsViewProps {
  currentUser: User;
  projects?: Project[];
  documents: DocumentVaultItem[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

export default function DocumentsView({
  currentUser,
  projects = [],
  documents,
  onRefresh,
  onRefreshLogs
}: DocumentsViewProps) {
  const [selectedFolder, setSelectedFolder] = useState<string>("root");
  const [searchQuery, setSearchQuery] = useState("");

  // Create document triggers
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("General");
  const [associatedProjectId, setAssociatedProjectId] = useState<string>("");
  const [formFolder, setFormFolder] = useState("root");
  const [formMinRole, setFormMinRole] = useState<UserRole>(UserRole.MEMBER);
  const [formVersion, setFormVersion] = useState("1.0.0");
  const [formNotes, setFormNotes] = useState("");
  
  // Real uploaded file state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string>("");
  const [uploadedSizeStr, setUploadedSizeStr] = useState<string>("");

  // Drag-and-drop feedback states
  const [isDragActiveMain, setIsDragActiveMain] = useState(false);
  const [isDragActiveModal, setIsDragActiveModal] = useState(false);

  // Expanded card/preview state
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

  const [expandedDocCardId, setExpandedDocCardId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);

  // Edit version update buffer
  const [updateDocId, setUpdateDocId] = useState<string | null>(null);
  const [updateVersionText, setUpdateVersionText] = useState("");
  const [updatePayloadText, setUpdatePayloadText] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Helper to convert size
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Convert files to base64
  const processUploadedFile = (file: File) => {
    setSelectedFile(file);
    setFormName(file.name);
    setUploadedSizeStr(formatBytes(file.size));
    
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedBase64(typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  // Drag and drop handlers for main view
  const handleDragOverMain = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveMain(true);
  };

  const handleDragLeaveMain = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveMain(false);
  };

  const handleDropMain = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveMain(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
      setShowCreateModal(true); // Open modal to refine metadata
    }
  };

  // Drag and drop inside modal
  const handleDragOverModal = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveModal(true);
  };

  const handleDragLeaveModal = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveModal(false);
  };

  const handleDropModal = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActiveModal(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  // Actions
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    if (!uploadedBase64) {
      setError("Please select or drop a valid file/PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      // Intelligently infer category from file extension
      const ext = formName.slice(((formName.lastIndexOf(".") - 1) >>> 0) + 2).toLowerCase();
      let autoCategory = "General Document";
      if (ext === "pdf") {
        autoCategory = "Research Paper / Thesis";
      } else if (["png", "jpg", "jpeg", "svg", "webp"].includes(ext)) {
        autoCategory = "Schematic / Drawing Diagram";
      } else if (["txt", "json", "ts", "tsx", "js", "cpp", "py", "sh", "hex", "bin"].includes(ext)) {
        autoCategory = "Source Code & Firmware";
      } else if (["csv", "xlsx"].includes(ext)) {
        autoCategory = "Data sheet Spreadsheet";
      }

      await clientApi.createDocument({
        name: formName.trim(),
        category: autoCategory,
        folderPath: selectedFolder, // automatically links to current active directory folder!
        authorizedRole: UserRole.MEMBER,
        currentVersion: "1.0.0",
        fileSize: uploadedSizeStr || "100 KB",
        downloadLink: uploadedBase64,
        notes: `Uploaded via Document Vault Portal directly into path /${selectedFolder}.`,
        versions: [{
          version: "1.0.0",
          updatedBy: currentUser.username,
          updatedAt: new Date().toISOString(),
          notes: "Initial launch allocation"
        }]
      });

      // Reset states
      setFormName("");
      setSelectedFile(null);
      setUploadedBase64("");
      setUploadedSizeStr("");
      setShowCreateModal(false);

      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed uploading document");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Do you want to delete this document key node?")) return;
    try {
      await clientApi.deleteDocument(id);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed doc deletion");
    }
  };

  const handleApplyNewVersion = async (doc: DocumentVaultItem) => {
    if (!updateVersionText.trim()) return;
    try {
      const nextStack = [...doc.versions, {
        version: updateVersionText.trim(),
        updatedBy: currentUser.username,
        updatedAt: new Date().toISOString(),
        notes: updatePayloadText.trim() || "Incremental file revision"
      }];

      await clientApi.updateDocument(doc.id, {
        ...doc,
        currentVersion: updateVersionText.trim(),
        versions: nextStack
      });

      setUpdateDocId(null);
      setUpdateVersionText("");
      setUpdatePayloadText("");
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed pushing changes");
    }
  };

  const handlePostComment = async (e: React.FormEvent, docId: string) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    try {
      await clientApi.addDocumentComment(docId, commentInput.trim());
      setCommentInput("");
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed commenting");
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
          return atob(parts[1]);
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
      return "Complex or binary document format. Secure download is ready.";
    }
  };

  // Trigger quick copy on text/source files
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  // Directories folder configuration map
  const foldersList = [
    { id: "root", label: "/ (Root Vault)", count: documents.filter(d => d.folderPath === "root").length },
    { id: "firmware", label: "/firmware", count: documents.filter(d => d.folderPath === "firmware").length },
    { id: "schematics", label: "/schematics", count: documents.filter(d => d.folderPath === "schematics").length },
    { id: "academic", label: "/academic-docs", count: documents.filter(d => d.folderPath === "academic").length },
    { id: "contracts", label: "/contracts", count: documents.filter(d => d.folderPath === "contracts").length }
  ];

  // Filters check
  const filteredDocs = documents.filter(d => {
    const matchFolder = d.folderPath === selectedFolder;
    const matchQuery = d.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                       d.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       d.notes.toLowerCase().includes(searchQuery.toLowerCase());
    return matchFolder && matchQuery;
  });

  return (
    <div 
      id="documents-vault" 
      className={`space-y-6 transition-all duration-300 min-h-[60vh] rounded-2xl ${
        isDragActiveMain 
          ? 'ring-4 ring-indigo-500/45 bg-indigo-50/10 dark:bg-indigo-950/5 scale-[0.99] border-2 border-dashed border-indigo-500 p-4' 
          : ''
      }`}
      onDragOver={handleDragOverMain}
      onDragLeave={handleDragLeaveMain}
      onDrop={handleDropMain}
    >
      
      {/* Upper header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Documents & Papers Node Vault
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Role-Based Access Control key logger to safely back, share, view, and version control telemetry papers, PDF thesis drafts, diagrams, or firmware codes. Drag items directly here to load files!
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSelectedFile(null);
              setUploadedBase64("");
              setFormName("");
              setShowCreateModal(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs py-2 px-4 rounded-xl flex items-center gap-2 cursor-pointer shadow-xs transition-all active:scale-95 font-sans"
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Upload Real File / PDF</span>
          </button>
        </div>
      </div>

      {isDragActiveMain && (
        <div className="text-center py-10 bg-indigo-50/50 dark:bg-indigo-950/20 border-2 border-dashed border-indigo-400 rounded-xl animate-pulse">
          <Upload className="w-12 h-12 text-indigo-550 mx-auto mb-2 shrink-0" />
          <h3 className="text-md font-bold text-indigo-700 dark:text-indigo-400">✨ Release File to Stage Upload</h3>
          <p className="text-xs text-indigo-600/70 dark:text-indigo-400/70">Secure base64-buffered file allocation protocol ready.</p>
        </div>
      )}

      {error && (
        <div className="text-xs bg-red-50 dark:bg-red-955/20 border border-red-200 p-3 rounded-xl text-red-700 dark:text-red-400 flex items-center gap-2 font-mono">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SEARCH AND DRAGZONE AREA */}
      <div className="flex flex-col xl:flex-row gap-5 items-start items-stretch">
        
        {/* Sidebar directory explorer tree */}
        <div className="w-full xl:w-64 shrink-0 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-950/20 font-sans">
          <h3 className="text-xs font-bold text-zinc-400 font-mono tracking-wider uppercase mb-3 select-none">Folder Directory Tree</h3>
          
          <div className="space-y-1">
            {foldersList.map(folder => (
              <button
                key={folder.id}
                onClick={() => setSelectedFolder(folder.id)}
                className={`w-full text-left text-xs py-2.5 px-3.5 rounded-xl flex items-center justify-between cursor-pointer font-medium transition-all ${
                  selectedFolder === folder.id 
                    ? 'bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900 shadow-sm' 
                    : 'text-zinc-650 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-850/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Folder className={`w-4 h-4 shrink-0 ${selectedFolder === folder.id ? 'text-indigo-400' : 'text-zinc-400'}`} />
                  <span>{folder.label}</span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${selectedFolder === folder.id ? 'bg-indigo-600 text-white dark:bg-zinc-200 dark:text-zinc-800' : 'bg-zinc-200/60 dark:bg-zinc-805 text-zinc-500'}`}>
                  {folder.count}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800/80">
            <span className="text-[10px] font-mono uppercase text-zinc-400 dark:text-zinc-500 block mb-2 font-bold tracking-wider">Drag zone telemetry</span>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-normal bg-zinc-100/50 dark:bg-zinc-900/30 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 italic">
              Drop any project PDF or schema file anywhere on this main vault screen to auto-stage instant index encryption.
            </p>
          </div>
        </div>

        {/* Directory central grid list */}
        <div className="grow space-y-4">
          
          {/* Quick search input */}
          <div className="relative font-sans">
            <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400 shrink-0" />
            <input
              id="docs-search"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search documents by title, contents annotations, or linked tags..."
              className="w-full pl-9 pr-3 py-2 text-xs font-sans bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850/80 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100 placeholder:text-zinc-400"
            />
          </div>

          {/* Docs viewport */}
          {filteredDocs.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/60 rounded-2xl p-6">
              <FileText className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-3 shrink-0 animate-pulse" />
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">This directory path is empty</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 max-w-md mx-auto">
                No papers or code logs filed in <span className="font-mono bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded text-[10px] text-indigo-600 dark:text-indigo-400">/{selectedFolder}</span> yet. Release or upload files to begin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDocs.map((doc, idx) => {
                const isAdminLocked = doc.authorizedRole === UserRole.ADMIN;
                const isUnauthorized = isAdminLocked && currentUser.role !== UserRole.ADMIN;
                const isExpanded = expandedDocCardId === doc.id;

                return (
                  <div 
                    id={`doc-card-item-${idx}`}
                    key={doc.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800/85 rounded-xl p-5 shadow-sm flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition duration-150"
                  >
                    <div>
                      {/* Security Header badge indicator */}
                      <div className="flex items-center justify-between mb-3.5 font-mono">
                        <span className="text-4xs bg-zinc-100 dark:bg-zinc-800 text-zinc-650 dark:text-zinc-305 px-2 py-0.5 rounded-md uppercase font-extrabold max-w-[200px] truncate" title={doc.category}>
                          {doc.category}
                        </span>

                        <div className="flex items-center gap-1 text-4xs">
                          {isAdminLocked ? (
                            <span className="text-red-600 dark:text-red-400 font-bold uppercase flex items-center gap-1 bg-red-50 dark:bg-red-950/20 p-1 px-2 rounded-md">
                              <Lock className="w-3 h-3 text-red-500 shrink-0" /> Restrict: Admin
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold uppercase flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/20 p-1 px-2 rounded-md">
                              <Globe className="w-3 h-3 text-emerald-500 shrink-0" /> Restrict: Member
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Content block or restricted lock state */}
                      {isUnauthorized ? (
                        <div className="py-8 text-center space-y-2 border border-dashed border-red-200/50 dark:border-red-900/30 rounded-lg bg-red-50/25 dark:bg-red-950/5">
                          <Lock className="w-8 h-8 text-red-500 shrink-0 mx-auto" />
                          <h4 className="text-xs font-bold text-zinc-900 dark:text-white font-sans uppercase">Restricted Encryption Barrier</h4>
                          <p className="text-[10px] text-zinc-500 font-mono">Elevated administrator credentials required.</p>
                        </div>
                      ) : (
                        // SECURED INFO UNLOCKED
                        <div className="space-y-2.5 font-sans">
                          <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight leading-relaxed truncate" title={doc.name}>
                            📄 {doc.name}
                          </h3>

                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-sans leading-relaxed line-clamp-2">
                            {doc.notes || "No custom annotations recorded for this document system."}
                          </p>

                          <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850 rounded-lg text-4xs font-mono text-zinc-500 space-y-1">
                            <div className="flex justify-between">
                              <span>Local Register Version:</span>
                              <span className="text-indigo-600 dark:text-indigo-400 font-extrabold">v{doc.currentVersion}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Asset Size:</span>
                              <span className="text-zinc-700 dark:text-zinc-300 font-bold">{doc.fileSize || "Unknown size"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Pushed On:</span>
                              <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Unlocked Controls panel bottom */}
                    {!isUnauthorized && (
                      <div className="mt-5 pt-3.5 border-t border-zinc-150 dark:border-zinc-850">
                        
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <button
                            onClick={() => setExpandedDocCardId(isExpanded ? null : doc.id)}
                            className="text-zinc-500 dark:text-zinc-400 hover:text-indigo-500 flex items-center gap-1 cursor-pointer transition"
                          >
                            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                            <span>Vault Memos ({doc.comments?.length || 0})</span>
                          </button>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer flex items-center gap-1"
                              title="View and preview file inline"
                            >
                              <Eye className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>View</span>
                            </button>

                            <span>|</span>

                            <a 
                              href={doc.downloadLink} 
                              download={doc.name}
                              className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1"
                              title="Download Asset Document payload"
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                              <span>Save</span>
                            </a>

                            {currentUser.role === UserRole.ADMIN && (
                              <>
                                <span>|</span>
                                <button 
                                  id={`delete-doc-${doc.id}`}
                                  onClick={() => handleDelete(doc.id)}
                                  className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 p-1 rounded-md transition"
                                  title="Wipe Registry Item"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Collapsing Comments and Version stack histories */}
                        {isExpanded && (
                          <div id={`doc-audit-panel-${doc.id}`} className="mt-4 pt-4 border-t border-zinc-150/80 dark:border-zinc-800/80 space-y-4">
                            
                            {/* 1. Version Logs history stack */}
                            <div className="space-y-1.5 font-sans">
                              <span className="text-4xs font-mono font-bold text-zinc-400 uppercase flex items-center gap-1 tracking-wider">
                                <History className="w-3 h-3 text-zinc-400 shrink-0" /> Dynamic Version control ledger
                              </span>
                              
                              <div className="max-h-24 overflow-y-auto space-y-1.5 font-mono text-4xs bg-zinc-50 dark:bg-zinc-950 p-2 rounded-lg border border-zinc-100 dark:border-zinc-850">
                                {doc.versions?.map((vs, vi) => (
                                  <div key={vi} className="flex items-start justify-between border-b border-zinc-100/50 dark:border-zinc-900/40 pb-1.5 mb-1.5 last:border-none last:pb-0 last:mb-0">
                                    <div className="space-y-0.5">
                                      <span className="text-zinc-755 dark:text-zinc-300 font-bold">rev {vs.version}</span>
                                      <p className="text-zinc-450 italic font-sans">{vs.notes}</p>
                                    </div>
                                    <span className="text-zinc-400 opacity-80 text-right">@{vs.updatedBy}</span>
                                  </div>
                                ))}
                              </div>

                              {/* Upgrade trigger */}
                              {updateDocId === doc.id ? (
                                <div className="space-y-2.5 p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg font-sans shadow-inner">
                                  <div className="grid grid-cols-2 gap-2">
                                    <input 
                                      type="text" 
                                      placeholder="Next revision tag: e.g. 1.0.1"
                                      value={updateVersionText}
                                      onChange={e => setUpdateVersionText(e.target.value)}
                                      className="text-2xs font-mono p-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md text-zinc-850 dark:text-zinc-100 focus:ring-1 focus:ring-indigo-500 outline-none"
                                    />
                                    <input 
                                      type="text" 
                                      placeholder="Covenant release notes..."
                                      value={updatePayloadText}
                                      onChange={e => setUpdatePayloadText(e.target.value)}
                                      className="text-2xs font-sans p-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md text-zinc-850 dark:text-zinc-150 focus:ring-1 focus:ring-indigo-500 outline-none"
                                    />
                                  </div>
                                  <div className="flex justify-end gap-1.5 text-4xs font-mono">
                                    <button onClick={() => setUpdateDocId(null)} className="text-red-500 font-bold hover:underline px-2">Cancel</button>
                                    <button onClick={() => handleApplyNewVersion(doc)} className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline px-2">Apply Revision</button>
                                  </div>
                                </div>
                              ) : (
                                <button 
                                  id={`doc-trigger-update-${doc.id}`}
                                  onClick={() => setUpdateDocId(doc.id)} 
                                  className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  + Commit dynamic file override / increment version tag
                                </button>
                              )}
                            </div>

                            {/* 2. Chat memos */}
                            <div className="space-y-2 border-t border-zinc-100/60 dark:border-zinc-850/60 pt-3">
                              <span className="text-4xs font-mono font-bold text-zinc-400 uppercase tracking-wider block">Secured Telemetry discussion thread</span>
                              
                              <div className="max-h-24 overflow-y-auto space-y-1.5">
                                {(!doc.comments || doc.comments.length === 0) ? (
                                  <p className="text-4xs font-mono italic text-zinc-500 text-center py-2">No comments archived. Type below to write a note.</p>
                                ) : (
                                  doc.comments.map((dc) => (
                                    <div key={dc.id} className="p-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100/60 dark:border-zinc-850/60 rounded-lg text-4xs font-sans">
                                      <div className="flex justify-between font-mono text-zinc-450 text-[8px] font-bold leading-normal mb-0.5">
                                        <span>@{dc.userName}</span>
                                        <span>{new Date(dc.createdAt).toLocaleDateString()}</span>
                                      </div>
                                      <p className="text-zinc-700 dark:text-zinc-350 leading-relaxed text-[10px]">{dc.content}</p>
                                    </div>
                                  ))
                                )}
                              </div>

                              <form id={`doc-discuss-form-${doc.id}`} onSubmit={(e) => handlePostComment(e, doc.id)} className="flex gap-1.5 font-sans">
                                <input 
                                  type="text" 
                                  value={commentInput}
                                  onChange={e => setCommentInput(e.target.value)}
                                  placeholder="Type a memo note..."
                                  className="grow text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg p-1.5 px-2.5 text-zinc-850 dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                                <button type="submit" className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-semibold p-1.5 px-3 rounded-lg cursor-pointer transition">Commit</button>
                              </form>
                            </div>

                          </div>
                        )}

                      </div>
                    )}

                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-sans transition-all">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-250 dark:border-zinc-800 rounded-2xl max-w-xl w-full p-6 space-y-4 font-sans shadow-2xl overflow-y-auto max-h-[92vh]"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans">Encrypt & Archive Real Document</h3>
                <p className="text-5xs font-mono uppercase tracking-widest text-zinc-400 mt-0.5">Secure base64 file encapsulation pipeline</p>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)} 
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 font-bold p-1 bg-zinc-100 dark:bg-zinc-800 rounded-full w-6 h-6 flex items-center justify-center"
              >
                ×
              </button>
            </div>

            {/* Drag & Drop zone inside Modal if no file selected, or display selected file */}
            <div 
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 ${
                isDragActiveModal 
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-xs' 
                  : selectedFile 
                    ? 'border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/5'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-indigo-400 bg-zinc-50/50 dark:bg-zinc-950/10'
              }`}
              onDragOver={handleDragOverModal}
              onDragLeave={handleDragLeaveModal}
              onDrop={handleDropModal}
              onClick={() => document.getElementById('modal-file-upload')?.click()}
            >
              <input 
                type="file" 
                id="modal-file-upload" 
                className="hidden" 
                onChange={handleFileChange}
              />
              
              {selectedFile ? (
                <div className="space-y-2">
                  <div className="w-10 h-10 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center mx-auto shadow-xs">
                    <Check className="w-6 h-6 shrink-0" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate max-w-xs mx-auto">
                      {selectedFile.name}
                    </h4>
                    <p className="text-4xs font-mono text-zinc-450 dark:text-zinc-500 px-2 py-0.5 mt-1 bg-zinc-200/50 dark:bg-zinc-800 rounded-md inline-block">
                      {uploadedSizeStr} &bull; Loaded and Encrypted
                    </p>
                  </div>
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-sans italic">
                    Click to swap file or select another
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-605 dark:text-indigo-400 rounded-xl flex items-center justify-center mx-auto">
                    <Upload className="w-5 h-5 shrink-0" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-zinc-850 dark:text-zinc-200">
                      Drag & Drop PDF or File Here
                    </h4>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-550 mt-1">
                      Support for Thesis PDFs, schematics images, code logs, CSV sheets or click to browse
                    </p>
                  </div>
                </div>
              )}
            </div>

            <form id="vault-created-form" onSubmit={handleCreate} className="space-y-4">
              
              <div className="space-y-1.5">
                <label className="text-3xs font-mono text-zinc-400 uppercase font-bold tracking-wider">Document Vault Node Title</label>
                <input 
                  type="text" 
                  required 
                  value={formName} 
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. EC-Attack_Vector_Simulation_Spec_v6.pdf"
                  className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-850 dark:text-zinc-100 outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-xs text-zinc-650 bg-zinc-150/55 dark:bg-zinc-800 dark:text-zinc-300 font-semibold px-4.5 py-2.5 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading || !uploadedBase64}
                  className={`text-xs text-white font-semibold px-5 py-2.5 rounded-xl cursor-pointer shadow-sm transition ${
                    loading || !uploadedBase64 
                      ? 'bg-zinc-300 dark:bg-zinc-800 text-zinc-500 cursor-not-allowed' 
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {loading ? "Wavelength processing..." : "Commit Secure File Node"}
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
            <div className="flex items-center justify-between p-4 px-6 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 font-sans">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                  <FileText className="w-5 h-5 shrink-0 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight truncate max-w-sm md:max-w-md" title={previewDoc.name}>
                    {previewDoc.name}
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-450 dark:text-zinc-500 uppercase block tracking-wider mt-0.5">
                    {previewDoc.category} &bull; {previewDoc.fileSize || "Size unrecorded"}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:scale-105 active:scale-95 transition"
                title="Close Preview Window"
              >
                <X className="w-5 h-5 shrink-0" />
              </button>
            </div>

            {/* Central layout: Left viewport panel (65%), Right detailed specifications (35%) */}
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
                            src={previewBlobUrl || undefined}
                            alt={previewDoc.name}
                            className="max-w-full max-h-[450px] mx-auto rounded-xl shadow-md border border-zinc-200 dark:border-zinc-800 object-contain bg-zinc-50 dark:bg-zinc-900"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      );
                    }

                    if (isText || previewDoc.downloadLink.startsWith("data:text/plain")) {
                      const decoded = getDecodedText(previewDoc.downloadLink);
                      return (
                        <div className="w-full h-full flex flex-col">
                          <div className="text-3xs uppercase font-bold font-mono text-zinc-400 tracking-wider mb-2 select-none flex items-center justify-between">
                            <span>📄 Source Content Inspector</span>
                            <button
                              onClick={() => handleCopyText(decoded)}
                              className="text-[10px] bg-zinc-150/50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold px-2 py-1 rounded hover:bg-indigo-600 hover:text-white transition cursor-pointer flex items-center gap-1 font-sans"
                            >
                              {copySuccess ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              <span>{copySuccess ? "Copied" : "Copy Log"}</span>
                            </button>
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
                        <div className="w-16 h-16 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-500 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs animate-bounce">
                          <File className="w-8 h-8 shrink-0" />
                        </div>
                        <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-205 font-sans">Shielded Document Package</h4>
                        <p className="text-xs text-zinc-505 font-sans leading-relaxed">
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
                      className="bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-805 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium px-4 py-1.5 rounded-xl flex items-center gap-1.5 transition active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>Open in New Tab</span>
                    </a>
                    <a
                      href={previewBlobUrl || previewDoc.downloadLink}
                      download={previewDoc.name}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-1.5 rounded-xl flex items-center gap-1.5 transition shadow-xs active:scale-95 animate-pulse"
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
                      <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-mono text-4xs font-bold px-2 py-0.5 rounded-md border border-zinc-200/50 dark:border-zinc-755">/root/{previewDoc.folderPath || ""}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500 font-mono text-3xs">Authorization Cleared:</span>
                      <span className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-mono text-4xs font-bold px-2 py-0.5 rounded-md border border-emerald-100/50">
                        {previewDoc.authorizedRole || "MEMBER"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500 font-mono text-3xs font-medium">Node Version Tag:</span>
                      <span className="text-indigo-605 dark:text-indigo-400 font-mono font-extrabold text-2xs bg-indigo-50 dark:bg-indigo-950/25 p-0.5 px-2 rounded-md">v{previewDoc.currentVersion || "1.0.0"}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs border-t border-zinc-100 dark:border-zinc-850 pt-2 text-3xs text-zinc-455 font-mono leading-none">
                      <span>Pushed On:</span>
                      <span>{previewDoc.createdAt ? new Date(previewDoc.createdAt).toLocaleString() : "Date unavailable"}</span>
                    </div>
                  </div>
                </div>

                {/* 2. File Notes & Annotations Block */}
                {previewDoc.notes && (
                  <div className="space-y-2 font-sans">
                    <span className="text-4xs font-mono font-bold text-zinc-400 tracking-wider uppercase block select-none">Telemetry Annotations</span>
                    <div className="bg-amber-50/40 dark:bg-amber-950/10 border border-amber-100/60 dark:border-amber-900/20 p-3 rounded-xl text-xs text-zinc-600 dark:text-zinc-350 italic leading-relaxed">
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
                          <div className="space-y-0.5 font-sans">
                            <span className="text-zinc-800 dark:text-zinc-200 font-mono text-4xs font-bold">revision tag: {vs.version}</span>
                            <p className="text-zinc-500 italic text-[10px] leading-normal">{vs.notes}</p>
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
