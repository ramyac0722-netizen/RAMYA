import React, { useState, useEffect, useMemo } from "react";
import { InventoryComponent, User, UserRole } from "../types";
import { clientApi } from "../api";
import { 
  Wrench, Download, Upload, Save, SortAsc, SortDesc, 
  Trash2, Plus, Search, HelpCircle, FileSpreadsheet, ShieldCheck, FileText
} from "lucide-react";
import { motion } from "motion/react";
import { jsPDF } from "jspdf";
import "jspdf-autotable";

interface InventoryViewProps {
  currentUser: User;
  components: InventoryComponent[];
  onRefresh: () => void;
  onRefreshLogs: () => void;
}

type SortField = "name" | "category" | "quantity" | "unitPrice" | "totalPrice";

export default function InventoryView({
  currentUser,
  components: initialComponents,
  onRefresh,
  onRefreshLogs
}: InventoryViewProps) {
  // We keep a local copy of components to support instant typing on the Excel grid
  const [gridData, setGridData] = useState<InventoryComponent[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // CSV Import state
  const [showImportBox, setShowImportBox] = useState(false);
  const [csvInput, setCsvInput] = useState("");
  const [importMode, setImportMode] = useState<"append" | "overwrite">("append");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    setGridData(initialComponents);
  }, [initialComponents]);

  // Handle cell text typing
  const handleCellChange = (id: string, field: keyof InventoryComponent, value: string) => {
    setGridData(prev => prev.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        // Auto calculate totals on cell change
        if (field === "quantity" || field === "unitPrice") {
          const qty = Number(updated.quantity) || 0;
          const uPrice = Number(updated.unitPrice) || 0;
          updated.totalPrice = qty * uPrice;
        }
        return updated;
      }
      return item;
    }));
  };

  const handleAddNewRow = () => {
    const newId = `comp-new-${Date.now()}`;
    const newRow: InventoryComponent = {
      id: newId,
      name: "",
      category: "",
      description: "",
      quantity: 1,
      unitPrice: 0.0,
      totalPrice: 0.0,
      supplier: "",
      purchaseDate: new Date().toISOString().split("T")[0],
      notes: "",
      updatedAt: new Date().toISOString()
    };
    setGridData(prev => [...prev, newRow]);
  };

  const handleDeleteRow = (id: string) => {
    setGridData(prev => prev.filter(c => c.id !== id));
  };

  // Push local grid back to server
  const handleBulkSave = async () => {
    setLoading(true);
    setMsg({ type: "", text: "" });
    try {
      // Exclude trailing empty cells
      const sanitized = gridData.filter(c => c.name.trim() !== "");
      const resList = await clientApi.bulkUpdateComponents(sanitized);
      setGridData(resList);
      setMsg({ type: "success", text: "Hardware grid records secured successfully." });
      onRefresh();
      onRefreshLogs();
    } catch (e: any) {
      setMsg({ type: "error", text: e.message || "Failed bulk saving." });
    } finally {
      setLoading(false);
    }
  };

  // CSV Export action
  const handleCSVExport = () => {
    if (gridData.length === 0) return;
    
    // Header Row
    const headers = ["Component Name", "Category", "Description", "Quantity", "Unit Price ($)", "Total Sum ($)", "Supplier", "Purchase Date", "Notes"];
    
    const rows = gridData.map(c => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.category.replace(/"/g, '""')}"`,
      `"${c.description.replace(/"/g, '""')}"`,
      c.quantity,
      c.unitPrice,
      c.totalPrice,
      `"${c.supplier.replace(/"/g, '""')}"`,
      c.purchaseDate,
      `"${c.notes.replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    
    // Initiate secure download anchor in iframe space
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `hardware_components_inventory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);
  };

  const handlePDFExport = () => {
    if (gridData.length === 0) return;

    try {
      const doc = new jsPDF();
      
      // Document title and headers
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Hardware Materials Matrix", 14, 20);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(110);
      doc.text(`Generated on State Archive: ${new Date().toISOString().split("T")[0]} UTC`, 14, 26);
      doc.text(`Core Authority Login: ${currentUser.username} (${currentUser.email})`, 14, 31);
      
      // Calculate total sum stats
      const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
      const statsTotalText = `Total Inventory Appraised Sum: ${currencyFormatter.format(totalSum)}`;
      doc.setFont("helvetica", "bold");
      doc.text(statsTotalText, 14, 38);
      doc.setTextColor(0);

      // Construct table elements
      const tableHeaders = [["Component Name", "Category", "Quantity", "Unit Price", "Total Price", "Supplier"]];
      const tableRows = processedData.map(c => [
        c.name || "(Unnamed Item)",
        c.category || "(Uncategorized)",
        c.quantity.toString(),
        currencyFormatter.format(c.unitPrice),
        currencyFormatter.format(c.totalPrice),
        c.supplier || "N/A"
      ]);

      // Trigger autoTable formatting
      (doc as any).autoTable({
        startY: 43,
        head: tableHeaders,
        body: tableRows,
        theme: "striped",
        headStyles: { fillColor: [79, 70, 229], halign: "left" }, // Indigo shade
        styles: { fontSize: 8, font: "helvetica" },
        columnStyles: {
          2: { halign: "right" },
          3: { halign: "right" },
          4: { halign: "right" }
        }
      });

      doc.save(`hardware_components_matrix_${new Date().toISOString().split("T")[0]}.pdf`);
      setMsg({ type: "success", text: "Staged Hardware Matrix compiled and exported successfully as PDF." });
    } catch (err: any) {
      setMsg({ type: "error", text: "Failed generating PDF output document: " + err.message });
    }
  };

  // CSV Import parser
  const handleCSVImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvInput.trim()) return;
    setLoading(true);
    setMsg({ type: "", text: "" });
    try {
      const updatedList = await clientApi.importComponentsCSV(csvInput, importMode);
      setGridData(updatedList);
      setCsvInput("");
      setShowImportBox(false);
      setMsg({ type: "success", text: `CSV Ingest completed successfully in "${importMode}" mode.` });
      onRefresh();
      onRefreshLogs();
    } catch (err: any) {
      setMsg({ type: "error", text: err.message || "Failed csv parse" });
    } finally {
      setLoading(false);
    }
  };

  // Sorting handlers
  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    gridData.forEach(g => {
      if (g.category.trim()) set.add(g.category.trim());
    });
    return Array.from(set);
  }, [gridData]);

  // Compute sorted/filtered lists
  const processedData = useMemo(() => {
    let list = [...gridData];

    // Filter Category
    if (selectedCategory !== "all") {
      list = list.filter(c => c.category === selectedCategory);
    }

    // Filter Query
    if (searchQuery.trim()) {
      list = list.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.supplier.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort
    list.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (typeof valA === "string" && typeof valB === "string") {
        return sortDirection === "asc" 
          ? valA.localeCompare(valB) 
          : valB.localeCompare(valA);
      } else {
        // Numbers sorting
        return sortDirection === "asc" 
          ? (valA as number) - (valB as number) 
          : (valB as number) - (valA as number);
      }
    });

    return list;
  }, [gridData, searchQuery, sortField, sortDirection, selectedCategory]);

  const totalSum = useMemo(() => {
    return processedData.reduce((acc, c) => acc + (c.totalPrice || 0), 0);
  }, [processedData]);

  return (
    <div id="inventory-spreadsheet-panel" className="space-y-4">
      
      {/* Header operations */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Hardware Materials Matrix
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Excel-style component spreadsheet with inline arithmetic. Double-click fields to update.
          </p>
        </div>

        {/* Sync actions bar */}
        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          <button
            onClick={() => setShowImportBox(!showImportBox)}
            className="text-xs bg-zinc-50 hover:bg-zinc-150 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-700 dark:text-zinc-350 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 cursor-pointer font-medium"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>CSV Ingest</span>
          </button>

          <button
            onClick={handleCSVExport}
            className="text-xs bg-zinc-50 hover:bg-zinc-150 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-700 dark:text-zinc-350 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 cursor-pointer font-medium"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePDFExport}
            className="text-xs bg-zinc-50 hover:bg-zinc-150 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-700 dark:text-zinc-350 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 cursor-pointer font-medium"
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-red-500" />
            <span>Download PDF</span>
          </button>

          <button
            onClick={handleBulkSave}
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-550 text-white font-semibold text-xs py-2 px-4 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{loading ? "Evolving..." : "Secure Grid Modifications"}</span>
          </button>
        </div>
      </div>

      {msg.text && (
        <div className={`text-xs p-3 rounded-lg border ${msg.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-900/30' : 'bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-300 border-red-101'}`}>
          {msg.text}
        </div>
      )}

      {/* CSV IMPORT DIALOG DROPDOWN */}
      {showImportBox && (
        <div className="p-4 bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-200 dark:border-zinc-850 rounded-xl space-y-3 font-sans">
          <div className="flex justify-between items-center border-b border-zinc-150 dark:border-zinc-800 pb-2">
            <span className="text-xs font-bold text-zinc-800 dark:text-zinc-205">Load External CSV Spreadsheet Nodes</span>
            <button onClick={() => setShowImportBox(false)} className="text-zinc-400 font-bold hover:text-zinc-600">×</button>
          </div>
          
          <form id="csv-spreadsheet-upload-pane" onSubmit={handleCSVImportSubmit} className="space-y-3">
            <div className="space-y-1">
              <span className="text-3xs text-zinc-450 dark:text-zinc-500 font-mono block">PASTE FORMATTED COMMA SLATE TEXT (Header: Component Name, Category, Description, Quantity, Unit Price...)</span>
              <textarea 
                value={csvInput}
                onChange={e => setCsvInput(e.target.value)}
                rows={4}
                required
                placeholder='Raspberry Pi 4,SBCs,8GB model,2,75,SparkFun,2026-04-12,Active testing'
                className="w-full text-xs font-mono bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-2.5 rounded focus:outline-none text-zinc-850 dark:text-zinc-200"
              />
            </div>

            <div className="flex items-center gap-4 text-xs font-sans">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input 
                  type="radio" 
                  name="importMode" 
                  value="append" 
                  checked={importMode === "append"} 
                  onChange={() => setImportMode("append")}
                  className="accent-indigo-505"
                />
                <span className="text-zinc-700 dark:text-zinc-300">Append items to database</span>
              </label>
              
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input 
                  type="radio" 
                  name="importMode" 
                  value="overwrite" 
                  checked={importMode === "overwrite"} 
                  onChange={() => setImportMode("overwrite")}
                  className="accent-indigo-505"
                />
                <span className="text-zinc-700 dark:text-zinc-300">Overwrite total database</span>
              </label>

              <button type="submit" className="ml-auto text-xs bg-indigo-500 hover:bg-indigo-600 text-white p-1 px-4 rounded cursor-pointer">Start Parse</button>
            </div>
          </form>
        </div>
      )}

      {/* FILTER BUTTONS & MATRIX DATA SEARCH */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-zinc-50 dark:bg-zinc-950 p-2 text-xs rounded-xl border border-zinc-150 dark:border-zinc-850 font-sans">
        
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label className="text-2xs font-mono text-zinc-500 uppercase shrink-0">Filter Category:</label>
          <select
            id="components-category-filter"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded px-2 py-1 focus:outline-none font-medium max-w-xs text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto font-sans">
          <div className="relative grow md:grow-0">
            <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-zinc-400 shrink-0" />
            <input 
              id="components-search"
              type="text" 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search component cells..."
              className="w-full sm:w-48 pl-7 pr-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
            />
          </div>

          <button
            onClick={handleAddNewRow}
            className="bg-zinc-900 hover:bg-zinc-850 dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 p-1.5 px-3 rounded flex items-center gap-1 cursor-pointer font-bold shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" /> Row
          </button>
        </div>
      </div>

      {/* SPREADSHEET RENDER CONTAINER */}
      <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-x-auto shadow-3xs bg-white dark:bg-zinc-900">
        <table className="w-full border-collapse text-left text-xs font-mono select-text min-w-4xl">
          <thead>
            <tr className="bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 uppercase text-3xs select-none">
              <th className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-12 text-center">Row</th>
              
              <th onClick={() => toggleSort("name")} className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-64 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-850 transition-colors">
                <div className="flex items-center gap-1">
                  <span>Name</span>
                  {sortField === 'name' ? (sortDirection === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />) : null}
                </div>
              </th>

              <th onClick={() => toggleSort("category")} className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-48 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-850 transition-colors">
                <div className="flex items-center gap-1">
                  <span>Category</span>
                  {sortField === 'category' ? (sortDirection === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />) : null}
                </div>
              </th>

              <th className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-72">Description</th>
              
              <th onClick={() => toggleSort("quantity")} className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-24 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-850 text-right transition-colors">
                <div className="flex items-center gap-1 justify-end">
                  <span>Qty</span>
                  {sortField === 'quantity' ? (sortDirection === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />) : null}
                </div>
              </th>

              <th onClick={() => toggleSort("unitPrice")} className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-28 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-850 text-right transition-colors">
                <div className="flex items-center gap-1 justify-end">
                  <span>Price ($)</span>
                  {sortField === 'unitPrice' ? (sortDirection === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />) : null}
                </div>
              </th>

              <th onClick={() => toggleSort("totalPrice")} className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-28 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-850 text-right transition-colors">
                <div className="flex items-center gap-1 justify-end">
                  <span>Total ($)</span>
                  {sortField === 'totalPrice' ? (sortDirection === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />) : null}
                </div>
              </th>

              <th className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-44">Supplier</th>
              
              <th className="p-2 border-r border-zinc-200 dark:border-zinc-800 w-64">Notes</th>
              
              <th className="p-2 text-center w-12 select-none font-bold">×</th>
            </tr>
          </thead>
          
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {processedData.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-zinc-400 dark:text-zinc-500 italic">
                  No cells matching filter query guidelines. Click Row above to define an entry.
                </td>
              </tr>
            ) : (
              processedData.map((row, index) => (
                <tr id={`inventory-row-${index}`} key={row.id} className="hover:bg-zinc-50/55 dark:hover:bg-zinc-950/20 group">
                  {/* Row index */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800 text-center select-none bg-zinc-50/80 dark:bg-zinc-950/30 text-zinc-400 text-3xs font-bold">
                    {index + 1}
                  </td>
                  
                  {/* Name cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="text" 
                      value={row.name} 
                      onChange={e => handleCellChange(row.id, "name", e.target.value)}
                      placeholder="Input name..."
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-zinc-900 dark:text-zinc-50 text-xs text-sans font-semibold"
                    />
                  </td>

                  {/* Category cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="text" 
                      value={row.category} 
                      onChange={e => handleCellChange(row.id, "category", e.target.value)}
                      placeholder="e.g. SBCs"
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-zinc-850 dark:text-zinc-200"
                    />
                  </td>

                  {/* Description cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="text" 
                      value={row.description} 
                      onChange={e => handleCellChange(row.id, "description", e.target.value)}
                      placeholder="Describe specs..."
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-zinc-500 dark:text-zinc-400"
                    />
                  </td>

                  {/* Quantity cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="number" 
                      value={row.quantity} 
                      onChange={e => handleCellChange(row.id, "quantity", e.target.value)}
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-right font-bold text-zinc-850 dark:text-zinc-100"
                    />
                  </td>

                  {/* Unit price cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                       type="number" 
                       step="0.01"
                       value={row.unitPrice} 
                       onChange={e => handleCellChange(row.id, "unitPrice", e.target.value)}
                       className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-right text-zinc-700 dark:text-zinc-300"
                    />
                  </td>

                  {/* Total auto computed */}
                  <td className="p-2 border-r border-zinc-200 dark:border-zinc-800 text-right bg-zinc-50/20 dark:bg-zinc-950/20 select-none text-indigo-500 dark:text-indigo-400 font-bold font-mono">
                    ${row.totalPrice.toFixed(2)}
                  </td>

                  {/* Supplier cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="text" 
                      value={row.supplier} 
                      onChange={e => handleCellChange(row.id, "supplier", e.target.value)}
                      placeholder="e.g. Adafruit"
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-zinc-650 dark:text-zinc-350"
                    />
                  </td>

                  {/* Notes cell */}
                  <td className="p-1 border-r border-zinc-200 dark:border-zinc-800">
                    <input 
                      type="text" 
                      value={row.notes} 
                      onChange={e => handleCellChange(row.id, "notes", e.target.value)}
                      placeholder="e.g. In safety cabinet"
                      className="w-full bg-transparent hover:bg-zinc-100/50 dark:hover:bg-zinc-850/50 focus:bg-white dark:focus:bg-zinc-950 p-1 border-none focus:outline-none text-zinc-500 dark:text-zinc-400"
                    />
                  </td>

                  {/* Action delete row */}
                  <td className="p-1.5 text-center">
                    <button 
                      onClick={() => handleDeleteRow(row.id)} 
                      className="text-red-400 hover:text-red-650 dark:hover:text-red-500 p-0.5 rounded cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Spreadsheet footer sum indicators */}
      <div className="flex flex-col sm:flex-row justify-between items-center bg-zinc-50 dark:bg-zinc-950/60 p-3.5 border border-zinc-100 dark:border-zinc-850 rounded-xl gap-4 font-sans text-xs">
        <div className="flex items-center gap-2 text-zinc-500 font-mono">
          <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Showing {processedData.length} lines on database viewport schema.</span>
        </div>
        
        <div className="flex items-center gap-1.5 font-mono">
          <span className="text-zinc-500 block">SPREADSHEET VALUE SUM:</span>
          <span className="text-sm font-extrabold text-indigo-650 dark:text-indigo-400 font-mono underline underline-offset-4 decoration-indigo-500/50">${totalSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
      </div>
    </div>
  );
}
