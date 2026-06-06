import React, { useState } from "react";
import { Product, User, UserRole, ProductMilestone, DocumentVaultItem } from "../types";
import { clientApi } from "../api";
import { 
  Boxes, Calendar, ShieldCheck, Plus, Check, Clock, Trash2,
  DollarSign, Activity, Users, Award, Tag, Info, AlertCircle
} from "lucide-react";
import { motion } from "motion/react";

interface ProductsViewProps {
  currentUser: User;
  products: Product[];
  documents: DocumentVaultItem[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

export default function ProductsView({
  currentUser,
  products,
  documents,
  onRefresh,
  onRefreshLogs
}: ProductsViewProps) {
  const [selectedType, setSelectedType] = useState<"all" | "collaborative" | "client">("all");
  
  // Create Product Buffer
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<"collaborative" | "client">("collaborative");
  const [formDesc, setFormDesc] = useState("");
  const [formClient, setFormClient] = useState("");
  const [formTeam, setFormTeam] = useState("");
  const [formStatus, setFormStatus] = useState<Product["status"]>("Idea");
  const [formBudget, setFormBudget] = useState(0);
  const [formRevenue, setFormRevenue] = useState(0);
  const [formDelivery, setFormDelivery] = useState("");
  const [formTech, setFormTech] = useState("");
  
  // Milestones local state within creator
  const [milestonesList, setMilestonesList] = useState<Omit<ProductMilestone, "id">[]>([]);
  const [mName, setMName] = useState("");
  const [mDate, setMDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // CRUD
  const handleAddMilestoneToBuffer = () => {
    if (!mName.trim()) return;
    setMilestonesList(prev => [
      ...prev, 
      { title: mName.trim(), dueDate: mDate || new Date().toISOString().split("T")[0], isCompleted: false }
    ]);
    setMName("");
    setMDate("");
  };

  const handleRemoveMilestoneFromBuffer = (idx: number) => {
    setMilestonesList(prev => prev.filter((_, i) => i !== idx));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setError("");
    setLoading(true);

    try {
      const teamArray = formTeam.split(",").map(t => t.trim()).filter(Boolean);
      const techArray = formTech.split(",").map(t => t.trim()).filter(Boolean);
      
      const hydratedMilestones = milestonesList.map((m, i) => ({
        id: `ms-${Date.now()}-${i}`,
        ...m
      }));

      await clientApi.createProduct({
        name: formName.trim(),
        type: formType,
        description: formDesc.trim(),
        clientName: formType === "client" ? formClient.trim() : undefined,
        teamMembers: teamArray.length > 0 ? teamArray : [currentUser.username],
        status: formStatus,
        budget: Number(formBudget),
        revenue: Number(formRevenue),
        deliveryDate: formDelivery || undefined,
        technologiesUsed: techArray,
        milestones: hydratedMilestones
      });

      // Clear
      setFormName("");
      setFormDesc("");
      setFormClient("");
      setFormTeam("");
      setFormBudget(0);
      setFormRevenue(0);
      setFormDelivery("");
      setFormTech("");
      setMilestonesList([]);
      setShowCreateModal(false);

      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to create product");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to permanently erase this product line?")) return;
    try {
      await clientApi.deleteProduct(id);
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to delete product");
    }
  };

  // Toggle single milestone state inside active product card
  const handleToggleMilestone = async (product: Product, milestoneId: string) => {
    const updatedMilestones = product.milestones.map(m => {
      if (m.id === milestoneId) return { ...m, isCompleted: !m.isCompleted };
      return m;
    });

    try {
      await clientApi.updateProduct(product.id, {
        ...product,
        milestones: updatedMilestones
      });
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setError(err.message || "Failed to toggle milestone check state");
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>, productName: string) => {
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
          category: `Product: ${productName}`,
          folderPath: "root",
          authorizedRole: UserRole.MEMBER,
          currentVersion: "1.0.0",
          fileSize: (file.size / 1024).toFixed(0) + " KB",
          downloadLink: base64Data,
          notes: `Product model resources uploaded directly from Product card on ${new Date().toLocaleDateString()}`,
          versions: [{
            version: "1.0.0",
            updatedBy: currentUser.username,
            updatedAt: new Date().toISOString(),
            notes: "Original model upload package allocation"
          }]
        });

        onRefresh();
        onRefreshLogs();
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError(err.message || "Failed parsing and staging file attachment.");
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p => {
    if (selectedType === "all") return true;
    return p.type === selectedType;
  });

  return (
    <div id="products-tab-panel" className="space-y-6">
      
      {/* Header and Add buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4 font-sans">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Products Vault
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Lifecycle monitoring for team-wide Integrated Products and custom Client Product allocations.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs py-2 px-3.5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors self-start md:self-auto font-sans"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Product Pipeline</span>
        </button>
      </div>

      {error && (
        <div className="text-xs bg-red-50 dark:bg-red-950/25 border border-red-100 dark:border-red-900/30 p-3 rounded-lg text-red-700 dark:text-red-400">
          <span>{error}</span>
        </div>
      )}

      {/* FILTER BUTTONS & QUICK GAUGE */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg self-start md:self-auto">
          {[
            { id: "all", label: "All Pipelines" },
            { id: "collaborative", label: "Integrated Products" },
            { id: "client", label: "Client Products" }
          ].map(tab => (
            <button
              id={`product-type-filter-${tab.id}`}
              key={tab.id}
              onClick={() => setSelectedType(tab.id as any)}
              className={`text-xs px-3.5 py-1.5 rounded-md font-medium cursor-pointer transition-all ${selectedType === tab.id ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-3xs' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* RENDER PRODUCTS LIST */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl">
          <Boxes className="w-10 h-10 text-zinc-300 dark:text-zinc-650 mx-auto mb-2 shrink-0 animate-pulse" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No active products found</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Spin up a new product structure using the provisioner controls.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredProducts.map((p, idx) => {
            const completedCount = p.milestones?.filter(m => m.isCompleted).length || 0;
            const totalCount = p.milestones?.length || 0;
            const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
            const netIncome = p.revenue - p.budget;

            return (
              <div 
                id={`product-pipeline-item-${idx}`}
                key={p.id} 
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-xl shadow-3xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <span className={`text-3xs font-mono font-bold uppercase px-2.5 py-0.5 rounded border ${p.type === 'collaborative' ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-450 border-emerald-100' : 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-450 border-amber-100'}`}>
                      {p.type === 'collaborative' ? 'Integrated Product' : 'Client Product'}
                    </span>

                    <span className={`text-3xs font-sans px-2 py-0.5 rounded-full font-semibold uppercase ${
                      p.status === 'Launched' ? 'bg-emerald-100/70 text-emerald-800 dark:bg-emerald-955/20 dark:text-emerald-400' :
                      p.status === 'In Development' || p.status === 'Beta' ? 'bg-indigo-100/70 text-indigo-800 dark:bg-indigo-955/20 dark:text-indigo-400' :
                      'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-350'
                    }`}>
                      {p.status}
                    </span>
                  </div>

                  {/* Header Title & Details */}
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans tracking-tight">
                      {p.name}
                    </h3>
                    {p.type === "client" && p.clientName && (
                      <p className="text-3xs font-mono text-zinc-500 uppercase flex items-center gap-1">
                        <Users className="w-3 h-3 text-indigo-500" />
                        <span>Client entity: {p.clientName}</span>
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans mt-2 leading-relaxed">
                    {p.description || "Core product description. No auxiliary details provided yet."}
                  </p>

                  {/* Finance Analytics Display Gauge */}
                  <div className="grid grid-cols-3 gap-3 p-3 bg-zinc-50 dark:bg-zinc-950 rounded-lg border border-zinc-100 dark:border-zinc-850 my-4 text-center font-mono">
                    <div className="space-y-0.5">
                      <span className="text-4xs text-zinc-500 block uppercase">Budget Cost</span>
                      <span className="text-xs font-bold text-zinc-850 dark:text-zinc-200">${p.budget.toLocaleString()}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-4xs text-zinc-500 block uppercase">Revenue Intake</span>
                      <span className="text-xs font-bold text-emerald-650 dark:text-emerald-450">${p.revenue.toLocaleString()}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-4xs text-zinc-500 block uppercase">Net Profit</span>
                      <span className={`text-xs font-bold ${netIncome >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-red-500'}`}>
                        ${netIncome.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Tech stack & teammates info */}
                  <div className="space-y-2 text-3xs font-mono mb-4 text-zinc-500">
                    {p.technologiesUsed && p.technologiesUsed.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Tag className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span>Technologies:</span>
                        {p.technologiesUsed.map(t => (
                          <span key={t} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-350 px-1 py-0.2 rounded">{t}</span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Users className="w-3 h-3 text-zinc-400 shrink-0" />
                      <span>Operators:</span>
                      {p.teamMembers?.map(m => (
                        <span key={m} className="text-zinc-800 dark:text-zinc-300 font-bold">@{m}</span>
                      )) || <span className="italic text-zinc-400">None assigned</span>}
                    </div>
                  </div>

                  {/* MILESTONES SECURE CHECKLIST */}
                  {totalCount > 0 && (
                    <div className="border-t border-zinc-100 dark:border-zinc-850 pt-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-3xs font-mono">
                        <span className="text-zinc-500">Product Milestones ({completedCount} / {totalCount})</span>
                        <span className="font-bold text-indigo-505">{completionPct}% Done</span>
                      </div>

                      {/* Bar line */}
                      <div className="w-full bg-zinc-100 dark:bg-zinc-850 h-1.5 rounded-full overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded" style={{ width: `${completionPct}%` }} />
                      </div>

                      {/* Checklist nodes */}
                      <div className="space-y-2 pt-1 font-mono text-2xs">
                        {p.milestones.map((ms, msIdx) => (
                          <div 
                            id={`milestone-row-${msIdx}`}
                            key={ms.id} 
                            className="flex items-center justify-between p-2 rounded bg-zinc-50/50 dark:bg-zinc-950/20 border border-zinc-100/50 dark:border-zinc-850/40"
                          >
                            <label className="flex items-center gap-2 cursor-pointer select-none grow">
                              <input
                                id={`milestone-check-${ms.id}`}
                                type="checkbox"
                                checked={ms.isCompleted}
                                onChange={() => handleToggleMilestone(p, ms.id)}
                                className="w-3.5 h-3.5 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 accent-emerald-500 shrink-0"
                              />
                              <span className={`text-zinc-755 dark:text-zinc-300 ${ms.isCompleted ? 'line-through text-zinc-400 dark:text-zinc-550' : ''}`}>
                                {ms.title}
                              </span>
                            </label>
                            <span className="text-4xs text-zinc-400 italic shrink-0">due: {ms.dueDate || "N/A"}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Product Assets Vault Attachments Segment */}
                  <div className="mt-4 pt-3 border-t border-dashed border-zinc-150 dark:border-zinc-800/80 space-y-2 font-sans text-2xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-bold text-zinc-400 uppercase tracking-wider block">Product Assets Vault</span>
                      
                      {/* Upload action button inline */}
                      <label className="text-[9px] text-indigo-600 dark:text-indigo-400 hover:text-white dark:hover:text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 border border-indigo-200 dark:border-indigo-800 hover:border-transparent px-2 py-0.5 rounded cursor-pointer font-bold transition font-mono uppercase tracking-wider select-none shrink-0">
                        <span>+ Drag/Upload</span>
                        <input 
                          type="file" 
                          className="hidden" 
                          onChange={(e) => handleUploadFile(e, p.name)} 
                        />
                      </label>
                    </div>

                    {/* Find documents categorized under this product */}
                    {(() => {
                      const matchingDocs = documents.filter(doc => doc.category === `Product: ${p.name}`);
                      if (matchingDocs.length === 0) {
                        return (
                          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono italic">No file archives locked to this product node yet.</p>
                        );
                      }
                      return (
                        <div className="space-y-1.5 max-h-24 overflow-y-auto">
                          {matchingDocs.map(doc => (
                            <div key={doc.id} className="flex items-center justify-between p-1.5 bg-zinc-50/50 dark:bg-zinc-950/40 border border-zinc-100 dark:border-zinc-855 rounded-lg">
                              <span className="text-[10px] truncate max-w-[150px] dark:text-zinc-300" title={doc.name}>
                                📄 {doc.name}
                              </span>
                              <div className="flex items-center gap-2 font-mono text-[8px] shrink-0">
                                <span className="text-zinc-400">{doc.fileSize}</span>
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

                {/* Bottom details tracker */}
                <div className="mt-5 pt-3.5 border-t border-zinc-100 dark:border-zinc-850 flex items-center justify-between text-3xs font-mono text-zinc-450 dark:text-zinc-400">
                  <div className="flex items-center gap-1 shrink-0">
                    <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>Completion Target: {p.deliveryDate || "TBD"}</span>
                  </div>

                  {currentUser.role === UserRole.ADMIN && (
                    <button
                      id={`delete-product-btn-${p.id}`}
                      onClick={() => handleDelete(p.id)}
                      className="p-1 px-2 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950/25 rounded cursor-pointer shrink-0 transition-colors"
                      title="Purge Pipeline"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* CREATE DIALOG MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-lg w-full max-h-screen overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 font-sans">Sieve New Product Node</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-zinc-400 hover:text-zinc-600 font-bold p-1">×</button>
            </div>

            <form id="product-creating-form" onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-450 uppercase">Product Name</label>
                  <input 
                    type="text" 
                    required 
                    value={formName} 
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Smart Multi-Sensor Hub SaaS"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Engagement Model</label>
                  <select 
                    id="new-product-type"
                    value={formType} 
                    onChange={e => setFormType(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  >
                    <option value="collaborative">Collaborative Build</option>
                    <option value="client">Bespoke Client Product</option>
                  </select>
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Current Status</label>
                  <select 
                    id="new-product-status"
                    value={formStatus} 
                    onChange={e => setFormStatus(e.target.value as any)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  >
                    <option value="Idea">Idea Draft</option>
                    <option value="In Development">In Development</option>
                    <option value="Beta">Beta Testing</option>
                    <option value="Launched">Launched Live</option>
                    <option value="Maintenance">Maintenance Node</option>
                  </select>
                </div>

                {formType === "client" && (
                  <div className="space-y-1 col-span-2">
                    <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Client Corporate Name</label>
                    <input 
                      type="text" 
                      required 
                      value={formClient} 
                      onChange={e => setFormClient(e.target.value)}
                      placeholder="e.g. Austin Logistics Corp"
                      className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-805 dark:text-zinc-100"
                    />
                  </div>
                )}

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Product Blueprint</label>
                  <textarea 
                    value={formDesc} 
                    onChange={e => setFormDesc(e.target.value)}
                    placeholder="Describe market viability, core stack parameters, etc..."
                    rows={2}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-805 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Budget Cost Allocation ($)</label>
                  <input 
                    type="number" 
                    value={formBudget} 
                    onChange={e => setFormBudget(Number(e.target.value))}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Expected Revenue ($)</label>
                  <input 
                    type="number" 
                    value={formRevenue} 
                    onChange={e => setFormRevenue(Number(e.target.value))}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Expected Delivery Date</label>
                  <input 
                    type="date" 
                    value={formDelivery} 
                    onChange={e => setFormDelivery(e.target.value)}
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-1">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Operators (comma divided)</label>
                  <input 
                    type="text" 
                    value={formTeam} 
                    onChange={e => setFormTeam(e.target.value)}
                    placeholder="e.g. admin, friend"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1 col-span-2">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-450 uppercase">Stack / Tech (comma divided)</label>
                  <input 
                    type="text" 
                    value={formTech} 
                    onChange={e => setFormTech(e.target.value)}
                    placeholder="e.g. React, D3, Express, WebSockets"
                    className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-2 text-zinc-850 dark:text-zinc-100"
                  />
                </div>

                {/* MILESTONE BUFFER BUILDER */}
                <div className="space-y-2 col-span-2 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                  <label className="text-3xs font-mono text-zinc-455 dark:text-zinc-455 uppercase block">Build Milestones Pipeline</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={mName} 
                      onChange={e => setMName(e.target.value)}
                      placeholder="Milestone title, e.g. Firmware completed"
                      className="grow text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-201 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                    />
                    <input 
                      type="date" 
                      value={mDate} 
                      onChange={e => setMDate(e.target.value)}
                      className="w-28 text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-201 dark:border-zinc-800 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100 placeholder-zinc-450"
                    />
                    <button 
                      type="button" 
                      onClick={handleAddMilestoneToBuffer}
                      className="text-xs bg-zinc-150 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 px-3 rounded cursor-pointer border border-zinc-200 dark:border-zinc-700 text-zinc-755 dark:text-zinc-300"
                    >
                      Buffer
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-24 overflow-y-auto pt-1 text-3xs font-mono">
                    {milestonesList.map((m, mIdx) => (
                      <div id={`milestone-draft-item-${mIdx}`} key={mIdx} className="flex items-center justify-between p-1.5 px-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded">
                        <span>{m.title} <span className="opacity-60">({m.dueDate})</span></span>
                        <button type="button" onClick={() => handleRemoveMilestoneFromBuffer(mIdx)} className="text-red-500 hover:underline">Remove</button>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-850">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="text-xs text-zinc-650 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-lg cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 font-sans font-semibold px-4.5 py-2 rounded-lg cursor-pointer shadow-xs"
                >
                  {loading ? "Allocating..." : "Launch Portfolios"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
}
