import { useState } from "react";
import {
  Plus,
  Copy,
  ExternalLink,
  Download,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
  Layers,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "@/lib/config";

export type TableRecord = {
  table_id: number;
  restaurant_id?: number;
  table_number: string;
  qr_code: string;
  qr_image_url?: string;
  qr_url?: string;
  capacity: number;
  status: "available" | "occupied" | "reserved" | "maintenance";
  location?: string | null;
};

interface TableQRCodesPanelProps {
  tables: TableRecord[];
  token: string;
  primaryColor?: string;
  isAdmin?: boolean;
  onRefresh: () => void;
}

export function TableQRCodesPanel({
  tables,
  token,
  primaryColor = "#EE7D00",
  isAdmin = false,
  onRefresh,
}: TableQRCodesPanelProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [capacity, setCapacity] = useState("4");
  const [location, setLocation] = useState("");
  const [bulkCount, setBulkCount] = useState("6");
  const [submitting, setSubmitting] = useState(false);
  const [zoomTable, setZoomTable] = useState<TableRecord | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://app.scanndine.com";
  const getTableUrl = (tbl: TableRecord) => `${origin}/${tbl.qr_code}`;

  const copyLink = (tbl: TableRecord) => {
    navigator.clipboard.writeText(getTableUrl(tbl));
    toast.success(`Copied Table ${tbl.table_number} QR link!`);
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/tables`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": token,
        },
        body: JSON.stringify({
          table_number: tableNumber.trim() || undefined,
          capacity: parseInt(capacity, 10) || 4,
          location: location.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Failed to add table");
        return;
      }
      toast.success(`Table ${json.data.table.table_number} created with fixed QR code!`);
      setAddOpen(false);
      setTableNumber("");
      setLocation("");
      onRefresh();
    } catch (err) {
      console.error(err);
      toast.error("Network error adding table");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const count = parseInt(bulkCount, 10);
    if (!count || count < 1 || count > 50) {
      toast.error("Enter a count between 1 and 50");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/tables/bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": token,
        },
        body: JSON.stringify({
          count,
          capacity: parseInt(capacity, 10) || 4,
          location: location.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Failed to create tables");
        return;
      }
      toast.success(`Added ${json.data.created} new table(s) with fixed QR codes!`);
      setAddOpen(false);
      setLocation("");
      onRefresh();
    } catch (err) {
      console.error(err);
      toast.error("Network error creating tables");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegenerateQR = async (tbl: TableRecord) => {
    if (!isAdmin) return;
    if (!confirm(`Regenerate QR code for Table ${tbl.table_number}? Any previously printed QR sticker for Table ${tbl.table_number} will stop working.`)) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/admin/tables/${tbl.table_id}/regenerate-qr`, {
        method: "POST",
        headers: { "x-staff-token": token },
      });
      const json = await res.json();
      if (res.ok) {
        toast.success(`QR regenerated for Table ${tbl.table_number}`);
        onRefresh();
      } else {
        toast.error(json.message || "Failed to regenerate QR");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error regenerating QR");
    }
  };

  const handleDeleteTable = async (tbl: TableRecord) => {
    if (!isAdmin) return;
    if (!confirm(`Delete Table ${tbl.table_number}?`)) return;
    try {
      const res = await fetch(`${API_BASE}/admin/tables/${tbl.table_id}`, {
        method: "DELETE",
        headers: { "x-staff-token": token },
      });
      const json = await res.json();
      if (res.ok) {
        toast.success(`Table ${tbl.table_number} deleted`);
        onRefresh();
      } else {
        toast.error(json.message || "Cannot delete table");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error deleting table");
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <QrCode className="size-4" style={{ color: primaryColor }} />
            Fixed Table QR Codes ({tables.length} Tables)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each table has a permanent, unique URL & QR code. Scanning a table's QR links customers strictly to that table.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setBulkMode(false);
              setAddOpen(true);
            }}
            className="h-9 px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-xs hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: primaryColor }}
          >
            <Plus className="size-4" /> Add Table
          </button>

          <button
            onClick={() => {
              setBulkMode(true);
              setBulkCount("6");
              setAddOpen(true);
            }}
            className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="size-3.5" /> Add Multiple
          </button>

          <button
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="size-3.5" /> Print QRs
          </button>
        </div>
      </div>

      {/* QR Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {tables.map((tbl) => {
          const url = getTableUrl(tbl);
          const pngDownloadUrl = `${API_BASE}/tables/qr/${encodeURIComponent(tbl.qr_code)}/image`;

          return (
            <div
              key={tbl.table_id}
              className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col items-center text-center shadow-xs hover:border-slate-300 transition-colors"
            >
              <div className="w-full flex items-center justify-between mb-3">
                <div className="text-left">
                  <span className="text-lg font-black text-slate-900">Table {tbl.table_number}</span>
                  <p className="text-[11px] text-slate-400">
                    {tbl.capacity} seats{tbl.location ? ` · ${tbl.location}` : ""}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    tbl.status === "occupied"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {tbl.status}
                </span>
              </div>

              {/* Scannable QR Code */}
              <button
                type="button"
                onClick={() => setZoomTable(tbl)}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:border-slate-400 transition-colors mb-3 cursor-pointer"
                title="Click to enlarge QR code"
              >
                <img
                  src={pngDownloadUrl}
                  alt={`QR Code for Table ${tbl.table_number}`}
                  className="size-36 object-contain"
                />
              </button>

              <p className="w-full font-mono text-[10px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2 py-1.5 truncate mb-3">
                {url}
              </p>

              <div className="w-full grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => copyLink(tbl)}
                  className="h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="size-3" /> Copy
                </button>
                <a
                  href={pngDownloadUrl}
                  download={`table-${tbl.table_number}-qr.png`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Download className="size-3" /> PNG
                </a>
                <a
                  href={`/${tbl.qr_code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <ExternalLink className="size-3" /> Open
                </a>
              </div>

              {isAdmin && (
                <div className="w-full flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-100 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleRegenerateQR(tbl)}
                    className="text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="size-3" /> Rotate QR
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTable(tbl)}
                    className="text-slate-400 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="size-3" /> Delete
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Table(s) Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {bulkMode ? "Add Multiple Tables" : "Add Extra Table"}
              </h3>
              <button onClick={() => setAddOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setBulkMode(false)}
                className={`flex-1 h-9 rounded-lg text-xs font-bold border ${
                  !bulkMode ? "text-white border-transparent" : "bg-white text-slate-600 border-slate-200"
                }`}
                style={!bulkMode ? { backgroundColor: primaryColor } : undefined}
              >
                Single Table
              </button>
              <button
                type="button"
                onClick={() => setBulkMode(true)}
                className={`flex-1 h-9 rounded-lg text-xs font-bold border ${
                  bulkMode ? "text-white border-transparent" : "bg-white text-slate-600 border-slate-200"
                }`}
                style={bulkMode ? { backgroundColor: primaryColor } : undefined}
              >
                Bulk Add
              </button>
            </div>

            <form onSubmit={bulkMode ? handleBulkAdd : handleAddSingle} className="mt-4 space-y-4">
              {bulkMode ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Number of Extra Tables to Create
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={bulkCount}
                    onChange={(e) => setBulkCount(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Tables will be auto-numbered sequentially after your existing tables and get fixed QR codes.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Table Number (leave blank for next number)
                  </label>
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder={`e.g. ${tables.length + 1} or Patio-1`}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Seats / Capacity</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Area / Location (optional)</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Outdoor, VIP"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-10 rounded-xl text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: primaryColor }}
                >
                  {submitting ? "Creating..." : bulkMode ? `Create ${bulkCount || 0} Tables` : "Create Table"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enlarged QR Modal */}
      {zoomTable && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setZoomTable(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900">Table {zoomTable.table_number}</h3>
              <button onClick={() => setZoomTable(null)} className="text-slate-400 hover:text-slate-600">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex justify-center p-3 bg-white border border-slate-200 rounded-2xl">
              <img
                src={`${API_BASE}/tables/qr/${encodeURIComponent(zoomTable.qr_code)}/image`}
                alt={`QR Code for Table ${zoomTable.table_number}`}
                className="size-60 object-contain"
              />
            </div>
            <p className="font-mono text-xs text-slate-600 break-all bg-slate-50 p-2 rounded-lg">
              {getTableUrl(zoomTable)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyLink(zoomTable)}
                className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
              >
                <Copy className="size-3.5" /> Copy URL
              </button>
              <a
                href={`/${zoomTable.qr_code}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 h-10 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ backgroundColor: primaryColor }}
              >
                <ExternalLink className="size-3.5" /> Test Table
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
