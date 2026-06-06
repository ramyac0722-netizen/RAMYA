import React, { useState } from "react";
import { ToolItem, User, UserRole } from "../types";
import { clientApi } from "../api";
import { 
  Wrench, ExternalLink, Plus, Search, Trash2, Edit, Save, X, Info, Tag
} from "lucide-react";
import { motion } from "motion/react";

interface ToolsViewProps {
  currentUser: User;
  tools: ToolItem[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

export default function ToolsView({
  currentUser,
  tools,
  onRefresh,
  onRefreshLogs
}: ToolsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Create Tool
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formLink, setFormLink] = useState("");
  const [formUsage, setFormUsage] = useState("");
  const [formLicense, setFormLicense] = useState("MIT");

  // Edit Tool
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editLink, setEditLink] = useState("");
  const [editUsage, setEditUsage] = useState("");
  const [editLicense, setEditLicense] = useState("MIT");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCategory.trim()) return;
    setLoading(true);
    setError("");
    try {
      await clientApi.createTool({
        name: formName.trim(),
        category: formCategory.trim(),
        description: formDesc.trim(),
        officialLink: formLink.trim(),
        usageNotes: formUsage.trim(),
        licenseType: formLicense.trim()
      });

      // Clear
      setFormName("");
      setFormCategory("");
      setFormDesc("");
      setFormLink("");
      setFormUsage("");
      setFormLicense("MIT");
      setShowCreateModal(false);

      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to create tool");
    } finally {
      setLoading(false);
    }
  };

  const handleStartEdit = (item: ToolItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditDesc(item.description);
    setEditLink(item.officialLink);
    setEditUsage(item.usageNotes);
    setEditLicense(item.licenseType);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || !editCategory.trim()) return;
    setLoading(true);
    try {
      await clientApi.updateTool(id, {
        name: editName.trim(),
        category: editCategory.trim(),
        description: editDesc.trim(),
        officialLink: editLink.trim(),
        usageNotes: editUsage.trim(),
        licenseType: editLicense.trim()
      });
      setEditingId(null);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to update tool");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Do you want to delete this tool reference?")) return;
    try {
      await clientApi.deleteTool(id);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to delete tool");
    }
  };

  // Extract categorizations
  const categories = Array.from(new Set(tools.map(t => t.category).filter(Boolean)));

  const filteredTools = tools.filter(t => {
    const matchCat = selectedCategory === "all" || t.category === selectedCategory;
    const matchQuery = t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       t.usageNotes.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div id="tools-library" className="space-y-6">
      
      {/* Upper bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Suite Tools Directory
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Official registers of compiler packages, signal analysers, and CAD electronics configurations.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs py-2 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors self-start md:self-auto font-sans"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Tool Reference</span>
        </button>
      </div>

      {error && (
        <div className="text-xs bg-red-50 dark:bg-red-950/25 border border-red-100 dark:border-red-900/40 p-3 rounded-lg text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      {/* FILTER CONTROLS */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label className="text-xs font-mono text-zinc-500 shrink-0 uppercase">Categories:</label>
          <select
            id="tools-category-dropdown"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 text-zinc-805 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="all">All Packages</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-2.5 top-2 text-zinc-400 shrink-0" />
          <input
            id="tools-search"
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search software systems..."
            className="w-full pl-8 pr-3 py-1.5 text-xs font-sans bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* TOOLS CARDS GRID */}
      {filteredTools.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl">
          <Wrench className="w-10 h-10 text-zinc-300 dark:text-zinc-650 mx-auto mb-2 shrink-0 animate-pulse" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No tools cataloged</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Submit your first EDA layout or debugger link above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTools.map((tool, idx) => {
            const isEditing = editingId === tool.id;

            return (
              <div 
                id={`tool-card-item-${idx}`}
                key={tool.id} 
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-xl shadow-3xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all flex flex-col justify-between"
              >
                {isEditing ? (
                  // EDIT STRUCT
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">Edit Tool Name</span>
                      <input 
                        type="text" 
                        value={editName} 
                        onChange={e => setEditName(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1.5 font-bold text-zinc-900 dark:text-white"
                      />
                    </div>
                    
                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">Category</span>
                      <input 
                        type="text" 
                        value={editCategory} 
                        onChange={e => setEditCategory(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1.5 text-zinc-850 dark:text-zinc-200"
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">Official Link</span>
                      <input 
                        type="url" 
                        value={editLink} 
                        onChange={e => setEditLink(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1.5 text-zinc-650 dark:text-zinc-300 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">Description</span>
                      <textarea 
                        value={editDesc} 
                        onChange={e => setEditDesc(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1.5 text-zinc-550 dark:text-zinc-400"
                        rows={2}
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">Usage Notes</span>
                      <textarea 
                        value={editUsage} 
                        onChange={e => setEditUsage(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1.5 text-zinc-550 dark:text-zinc-450"
                        rows={2}
                      />
                    </div>

                    <div className="space-y-1">
                      <span className="text-4xs font-mono text-zinc-400 uppercase font-bold">License Type</span>
                      <input 
                        type="text" 
                        value={editLicense} 
                        onChange={e => setEditLicense(e.target.value)}
                        className="w-full text-xs bg-zinc-55 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded p-1.5 text-zinc-850 dark:text-zinc-200"
                      />
                    </div>

                    <div className="flex justify-end gap-1.5 pt-2">
                      <button onClick={() => setEditingId(null)} className="p-1 px-3.5 bg-zinc-50 border border-zinc-200 dark:bg-zinc-950 dark:border-zinc-800 rounded text-3xs font-mono cursor-pointer text-zinc-500">Cancel</button>
                      <button onClick={() => handleSaveEdit(tool.id)} className="p-1 px-4 text-xs bg-emerald-600 text-white rounded cursor-pointer font-bold">Save</button>
                    </div>
                  </div>
                ) : (
                  // DISPLAY CARD
                  <div className="flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-4xs font-mono bg-zinc-105 border border-zinc-200 dark:bg-zinc-800 dark:border-zinc-700 font-bold uppercase rounded px-2 py-0.5 text-zinc-600 dark:text-zinc-350 shrink-0">
                          {tool.category || "General"}
                        </span>
                        
                        <span className="text-4xs font-mono font-bold text-indigo-500 border border-indigo-100 dark:border-indigo-900/30 px-1.5 rounded uppercase">
                          {tool.licenseType || "GNU"}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight">
                        {tool.name}
                      </h3>

                      <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans leading-relaxed">
                        {tool.description || "No customized documentation specs submitted."}
                      </p>

                      {tool.usageNotes && (
                        <div className="p-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150/70 dark:border-zinc-850/60 rounded-lg text-3xs font-mono leading-relaxed text-zinc-600 dark:text-zinc-400">
                          <span className="font-extrabold text-indigo-500 block uppercase mb-0.5">Teambuild Guides:</span>
                          <span className="italic">{tool.usageNotes}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-zinc-100 dark:border-zinc-850 pt-3 text-3xs font-mono">
                      
                      {tool.officialLink ? (
                        <a 
                          href={tool.officialLink} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="flex items-center gap-1 hover:underline text-indigo-500 font-bold shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>Official Platform</span>
                        </a>
                      ) : (
                        <span className="text-zinc-450 italic">No link cataloged</span>
                      )}

                      <div className="flex items-center gap-2">
                        <button 
                          id={`edit-tool-${tool.id}`}
                          onClick={() => handleStartEdit(tool)} 
                          className="p-1 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
                          title="Edit Tool"
                        >
                          <Edit className="w-3.5 h-3.5 shrink-0" />
                        </button>
                        
                        {(currentUser.role === UserRole.ADMIN) && (
                          <button 
                            id={`delete-tool-${tool.id}`}
                            onClick={() => handleDelete(tool.id)} 
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded cursor-pointer"
                            title="Delete Anchor"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full p-5 space-y-4 font-sans"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans">Sieve New Tool Node</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-zinc-400 hover:text-zinc-650 font-bold p-1">×</button>
            </div>

            <form id="tool-creation-inputs" onSubmit={handleCreate} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Tool Name</label>
                <input 
                  type="text" 
                  required 
                  value={formName} 
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. Saleae Logic Pro"
                  className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Category</label>
                  <input 
                    type="text" 
                    required 
                    value={formCategory} 
                    onChange={e => setFormCategory(e.target.value)}
                    placeholder="e.g. Logic Analyzers"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">License Type</label>
                  <input 
                    type="text" 
                    value={formLicense} 
                    onChange={e => setFormLicense(e.target.value)}
                    placeholder="e.g. Proprietary / MIT"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Official Hub Link</label>
                <input 
                  type="url" 
                  value={formLink} 
                  onChange={e => setFormLink(e.target.value)}
                  placeholder="https://..."
                  className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Description</label>
                <textarea 
                  value={formDesc} 
                  onChange={e => setFormDesc(e.target.value)}
                  rows={2}
                  placeholder="Brief summary of compiled packages..."
                  className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Teambuild Usage Notes</label>
                <textarea 
                  value={formUsage} 
                  onChange={e => setFormUsage(e.target.value)}
                  rows={2}
                  placeholder="Usage instructions inside the shared lab room..."
                  className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.8 text-zinc-850 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-xs text-zinc-650 bg-zinc-50 border border-zinc-200 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-400 px-3.5 py-2 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 px-4.5 py-2 rounded-lg cursor-pointer font-semibold shadow-xs"
                >
                  {loading ? "Aligning..." : "Allocate Tool"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
}
