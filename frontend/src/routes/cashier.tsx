import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { getSocket } from "@/lib/socket";
import { toast } from "sonner";
import {
  CheckCircle,
  RefreshCw,
  DollarSign,
  Lock,
  ArrowRight,
  History,
  LayoutGrid,
  Plus,
  QrCode,
  ArrowRightLeft,
  X,
  AlertTriangle,
  Gift,
  UserX,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { OrderHistory } from "@/components/OrderHistory";
import { TableQRCodesPanel, type TableRecord } from "@/components/TableQRCodesPanel";
import { money } from "@/lib/store";
import { API_BASE } from "@/lib/config";

export const Route = createFileRoute("/cashier")({
  head: () => ({
    meta: [{ title: "Cashier Dashboard — Staff Only" }],
  }),
  component: CashierScreen,
});

type ActiveOrderItem = {
  order_item_id: number;
  menu_item_id: number;
  quantity: number;
  subtotal: number | string;
  item_status: string;
  menuItem?: { name: string; category?: string };
};

type TableData = TableRecord & {
  activeOrder?:
    | {
        order_id: number;
        order_number: string;
        status: string;
        payment_status: string;
        total_amount: number;
        itemCount: number;
        items: ActiveOrderItem[];
      }
    | undefined;
};

type RestaurantStaffInfo = {
  restaurantId: number;
  name: string;
  slug: string;
  role: string;
  token: string;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string;
  tokens: {
    kitchen: string;
    cashier: string;
    admin: string;
  };
};

const CLEAR_REASONS = [
  {
    id: "paid_cash",
    label: "Paid in Cash / Outside App",
    desc: "Bill was settled in cash or external POS terminal",
    badge: "Revenue Recorded",
    icon: DollarSign,
    color: "emerald",
  },
  {
    id: "comped",
    label: "Comped by Manager",
    desc: "Manager comped the order (recorded at 0 EGP)",
    badge: "0 EGP Comped",
    icon: Gift,
    color: "purple",
  },
  {
    id: "walkout",
    label: "Customer Walkout",
    desc: "Customers left without paying",
    badge: "Unpaid Walkout",
    icon: UserX,
    color: "red",
  },
  {
    id: "junk_scan",
    label: "Accidental / Junk QR Scan",
    desc: "Someone scanned by mistake or just browsed",
    badge: "Cancelled",
    icon: Trash2,
    color: "slate",
  },
  {
    id: "wrong_table",
    label: "Wrong Table Opened",
    desc: "Staff or guest opened the wrong table",
    badge: "Cancelled",
    icon: AlertTriangle,
    color: "amber",
  },
  {
    id: "quick_reset",
    label: "Party Left / Quick Reset",
    desc: "Reset table immediately for next guests",
    badge: "Reset",
    icon: RotateCcw,
    color: "blue",
  },
  {
    id: "changed_mind",
    label: "Test Order / Changed Mind",
    desc: "Test order or customer cancelled before prep",
    badge: "Cancelled",
    icon: X,
    color: "slate",
  },
] as const;

function CashierScreen() {
  const [token, setToken] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const urlToken = new URLSearchParams(window.location.search).get("token");
      return urlToken || sessionStorage.getItem("scanndine_staff_cashier_token") || "";
    }
    return "";
  });

  const [staffInfo, setStaffInfo] = useState<RestaurantStaffInfo | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [manualTokenInput, setManualTokenInput] = useState("");

  const [tables, setTables] = useState<TableData[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentTab, setCurrentTab] = useState<"floor" | "qr" | "history">("floor");

  // Add Extra Table Modal
  const [addTableOpen, setAddTableOpen] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState("4");
  const [newTableLocation, setNewTableLocation] = useState("");
  const [addingTable, setAddingTable] = useState(false);

  // Clear Table Modal
  const [clearTarget, setClearTarget] = useState<TableData | null>(null);
  const [clearReason, setClearReason] = useState<string>("paid_cash");
  const [clearNote, setClearNote] = useState("");
  const [clearing, setClearing] = useState(false);

  // Transfer Items Modal
  const [transferSource, setTransferSource] = useState<TableData | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>("");
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [transferring, setTransferring] = useState(false);

  const primary = staffInfo?.primaryColor || "#EE7D00";
  const secondary = staffInfo?.secondaryColor || "#9A4222";

  const validateToken = async (tok: string) => {
    if (!tok.trim()) {
      setAuthChecking(false);
      return;
    }
    setAuthChecking(true);
    try {
      const res = await fetch(`${API_BASE}/staff/validate/${tok.trim()}`);
      if (res.ok) {
        const data = await res.json();
        if (!["cashier", "admin"].includes(data.data?.role)) {
          setStaffInfo(null);
          toast.error("This token does not have Cashier access");
        } else {
          setStaffInfo(data.data);
          sessionStorage.setItem("scanndine_staff_cashier_token", tok.trim());
        }
      } else {
        setStaffInfo(null);
        toast.error("Unauthorized staff token");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error validating staff token");
    } finally {
      setAuthChecking(false);
    }
  };

  useEffect(() => {
    if (token) {
      validateToken(token);
    } else {
      setAuthChecking(false);
    }
  }, [token]);

  const fetchTablesAndOrders = useCallback(async () => {
    if (!staffInfo) return;
    try {
      setLoading((prev) => (tables.length === 0 ? true : prev));
      const [tablesRes, ordersRes] = await Promise.all([
        fetch(`${API_BASE}/tables`, {
          headers: { "x-staff-token": staffInfo.token },
        }),
        fetch(
          `${API_BASE}/orders?status=pending,confirmed,preparing,ready,served&restaurant_id=${staffInfo.restaurantId}`,
          {
            headers: { "x-staff-token": staffInfo.token },
          }
        ),
      ]);

      const tablesJson = await tablesRes.json();
      const ordersJson = await ordersRes.json();

      const dbTables: TableRecord[] = tablesJson?.data?.tables || [];
      const activeOrders: any[] = ordersJson?.data?.orders || [];

      const merged: TableData[] = dbTables.map((tbl) => {
        const order = activeOrders.find(
          (o: any) =>
            Number(o.table_id) === Number(tbl.table_id) ||
            String(o.table?.table_number) === String(tbl.table_number)
        );

        return {
          ...tbl,
          status: order ? "occupied" : tbl.status,
          activeOrder: order
            ? {
                order_id: order.order_id,
                order_number: order.order_number,
                status: order.status,
                payment_status: order.payment_status || "pending",
                total_amount: parseFloat(order.total_amount || 0),
                itemCount:
                  order.items?.reduce((sum: number, it: any) => sum + (it.quantity || 1), 0) || 0,
                items: order.items || [],
              }
            : undefined,
        };
      });

      setTables(merged);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [staffInfo]);

  useEffect(() => {
    if (!staffInfo) return;

    fetchTablesAndOrders();

    const socket = getSocket();
    socket.emit("join-cashier", { restaurantId: staffInfo.restaurantId });

    const handleCashRequest = (data: any) => {
      toast.warning(`🔔 Bill Requested for Table ${data.tableNumber}!`, { duration: 8000 });
      fetchTablesAndOrders();
    };

    const handleRefresh = () => fetchTablesAndOrders();

    socket.on("cash-payment-requested", handleCashRequest);
    socket.on("new-order", handleRefresh);
    socket.on("order-completed", handleRefresh);
    socket.on("order-updated", handleRefresh);
    socket.on("tables-updated", handleRefresh);

    const interval = setInterval(fetchTablesAndOrders, 10000);

    return () => {
      socket.off("cash-payment-requested", handleCashRequest);
      socket.off("new-order", handleRefresh);
      socket.off("order-completed", handleRefresh);
      socket.off("order-updated", handleRefresh);
      socket.off("tables-updated", handleRefresh);
      clearInterval(interval);
    };
  }, [staffInfo, fetchTablesAndOrders]);

  const handleAddExtraTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffInfo) return;
    setAddingTable(true);
    try {
      const res = await fetch(`${API_BASE}/tables`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": staffInfo.token,
        },
        body: JSON.stringify({
          table_number: newTableNumber.trim() || undefined,
          capacity: parseInt(newTableCapacity, 10) || 4,
          location: newTableLocation.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Failed to add table");
        return;
      }
      toast.success(`Table ${json.data.table.table_number} added & synced to database!`);
      setAddTableOpen(false);
      setNewTableNumber("");
      setNewTableLocation("");
      fetchTablesAndOrders();
    } catch (err) {
      console.error(err);
      toast.error("Network error adding table");
    } finally {
      setAddingTable(false);
    }
  };

  const openClearModal = (tbl: TableData) => {
    setClearTarget(tbl);
    setClearReason(
      tbl.activeOrder && tbl.activeOrder.itemCount > 0 ? "paid_cash" : "junk_scan"
    );
    setClearNote("");
  };

  const handleConfirmClear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffInfo || !clearTarget) return;
    setClearing(true);
    try {
      const res = await fetch(`${API_BASE}/tables/${clearTarget.table_id}/clear`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": staffInfo.token,
        },
        body: JSON.stringify({
          reason: clearReason,
          paymentMethod: "cash",
          note: clearNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Failed to clear table");
        return;
      }
      toast.success(`Table ${clearTarget.table_number} cleared!`);
      setClearTarget(null);
      fetchTablesAndOrders();
    } catch (err) {
      console.error(err);
      toast.error("Network error clearing table");
    } finally {
      setClearing(false);
    }
  };

  const openTransferModal = (tbl: TableData) => {
    setTransferSource(tbl);
    const items = tbl.activeOrder?.items || [];
    setSelectedItemIds(items.map((it) => it.order_item_id));
    const firstAvailable = tables.find(
      (t) => t.table_id !== tbl.table_id && t.status === "available"
    );
    const firstOther = tables.find((t) => t.table_id !== tbl.table_id);
    setTransferTargetId(String(firstAvailable?.table_id || firstOther?.table_id || ""));
  };

  const toggleItemSelection = (itemId: number) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffInfo || !transferSource || !transferTargetId) return;

    const totalSourceItems = transferSource.activeOrder?.items?.length || 0;
    if (totalSourceItems > 0 && selectedItemIds.length === 0) {
      toast.error("Select at least one item to transfer");
      return;
    }

    setTransferring(true);
    try {
      const res = await fetch(`${API_BASE}/tables/${transferSource.table_id}/transfer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": staffInfo.token,
        },
        body: JSON.stringify({
          targetTableId: Number(transferTargetId),
          itemIds: totalSourceItems > 0 ? selectedItemIds : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Failed to transfer items");
        return;
      }
      toast.success(json.message || "Items transferred!");
      setTransferSource(null);
      fetchTablesAndOrders();
    } catch (err) {
      console.error(err);
      toast.error("Network error transferring items");
    } finally {
      setTransferring(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Verifying cashier terminal key...</p>
        </div>
      </div>
    );
  }

  if (!staffInfo) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-xl">
          <div className="size-14 mx-auto mb-4 rounded-2xl bg-red-50 text-red-500 grid place-items-center">
            <Lock className="size-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Cashier Terminal Locked</h1>
          <p className="text-sm text-slate-500 mb-6">
            This dashboard is restricted to staff. Please enter your restaurant cashier access token.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              validateToken(manualTokenInput);
            }}
            className="space-y-3 text-left"
          >
            <label className="block text-xs font-semibold text-slate-700">Enter Cashier Access Token</label>
            <input
              value={manualTokenInput}
              onChange={(e) => setManualTokenInput(e.target.value)}
              placeholder="e.g. cashier-lil-kitchen-2e7b"
              className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              Unlock Terminal <ArrowRight className="size-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  const billRequestedCount = tables.filter((t) => t.activeOrder?.payment_status === "processing").length;
  const occupiedCount = tables.filter((t) => t.status === "occupied" || !!t.activeOrder).length;

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col"
      style={{
        "--theme-primary": primary,
        "--theme-secondary": secondary,
      } as React.CSSProperties}
    >
      {/* Top Bar */}
      <header className="min-h-16 border-b border-slate-200 bg-white px-6 py-2 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          {staffInfo.logoUrl ? (
            <img
              src={staffInfo.logoUrl}
              alt={staffInfo.name}
              className="h-10 w-auto max-w-[120px] object-contain rounded bg-slate-50 p-1 border border-slate-200"
            />
          ) : (
            <div
              className="grid size-10 place-items-center rounded-lg text-white"
              style={{ backgroundColor: primary }}
            >
              <DollarSign className="size-6" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Cashier & Floor Control</h1>
              <span
                className="text-[10px] uppercase font-black px-2 py-0.5 rounded text-white"
                style={{ backgroundColor: primary }}
              >
                {staffInfo.name}
              </span>
            </div>
            <p className="text-xs text-slate-500">Floor Management, Table Transfers & Settlements</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            Occupied: <b>{occupiedCount}/{tables.length}</b>
          </span>
          {billRequestedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 animate-pulse">
              🔔 Bills Pending: <b>{billRequestedCount}</b>
            </span>
          )}

          <button
            onClick={() => setAddTableOpen(true)}
            className="h-9 px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-xs hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: primary }}
          >
            <Plus className="size-4" /> Add Extra Table
          </button>

          <button
            onClick={fetchTablesAndOrders}
            className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="size-4" />
          </button>

          <Link
            to="/kitchen"
            search={{ token: staffInfo.tokens.kitchen } as any}
            className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 rounded-md hover:border-slate-400"
          >
            Kitchen →
          </Link>
          {staffInfo.role === "admin" && (
            <Link
              to="/admin"
              search={{ token: staffInfo.tokens.admin } as any}
              className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 rounded-md hover:border-slate-400"
            >
              Admin →
            </Link>
          )}
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-slate-200 px-6 py-2.5 flex items-center gap-2">
        <button
          onClick={() => setCurrentTab("floor")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: currentTab === "floor" ? primary : "transparent",
            color: currentTab === "floor" ? "#ffffff" : "#475569",
            border: currentTab === "floor" ? "none" : "1px solid #e2e8f0",
          }}
        >
          <LayoutGrid className="size-3.5" /> Floor Control ({tables.length})
        </button>

        <button
          onClick={() => setCurrentTab("qr")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: currentTab === "qr" ? primary : "transparent",
            color: currentTab === "qr" ? "#ffffff" : "#475569",
            border: currentTab === "qr" ? "none" : "1px solid #e2e8f0",
          }}
        >
          <QrCode className="size-3.5" /> Table QR Codes
        </button>

        <button
          onClick={() => setCurrentTab("history")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: currentTab === "history" ? primary : "transparent",
            color: currentTab === "history" ? "#ffffff" : "#475569",
            border: currentTab === "history" ? "none" : "1px solid #e2e8f0",
          }}
        >
          <History className="size-3.5" /> Order History
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-6">
        {currentTab === "history" ? (
          <div className="max-w-6xl mx-auto bg-slate-900 rounded-3xl p-6 shadow-sm">
            <OrderHistory
              token={staffInfo.token}
              restaurantId={staffInfo.restaurantId}
              isAdmin={false}
              primaryColor={primary}
              secondaryColor={secondary}
            />
          </div>
        ) : currentTab === "qr" ? (
          <div className="max-w-7xl mx-auto">
            <TableQRCodesPanel
              tables={tables}
              token={staffInfo.token}
              primaryColor={primary}
              isAdmin={staffInfo.role === "admin"}
              onRefresh={fetchTablesAndOrders}
            />
          </div>
        ) : loading ? (
          <div className="grid place-items-center h-64 text-slate-400">Loading tables...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {tables.map((tbl) => {
              const isOccupied = tbl.status === "occupied" || !!tbl.activeOrder;
              const isBillRequested = tbl.activeOrder?.payment_status === "processing";

              return (
                <div
                  key={tbl.table_id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm transition-all flex flex-col justify-between ${
                    isBillRequested
                      ? "border-amber-400 ring-2 ring-amber-300 bg-amber-50/20"
                      : isOccupied
                      ? "border-slate-300"
                      : "border-slate-200 opacity-90"
                  }`}
                >
                  {/* Card Header */}
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-2xl font-black text-slate-900">Table {tbl.table_number}</span>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Capacity: {tbl.capacity} seats{tbl.location ? ` · ${tbl.location}` : ""}
                        </p>
                      </div>

                      {isBillRequested ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-amber-500 text-white animate-pulse">
                          🔔 Bill Requested
                        </span>
                      ) : isOccupied ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full text-white"
                          style={{ backgroundColor: primary }}
                        >
                          {tbl.activeOrder ? `Dining (${tbl.activeOrder.status})` : "Occupied"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                          Available ✓
                        </span>
                      )}
                    </div>

                    {/* Order Details if active */}
                    {isOccupied && tbl.activeOrder ? (
                      <div className="py-4 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Active Order:</span>
                          <span className="font-mono font-bold text-slate-800">#{tbl.activeOrder.order_id}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Items Ordered:</span>
                          <span className="font-semibold text-slate-800">{tbl.activeOrder.itemCount} items</span>
                        </div>
                        {tbl.activeOrder.items.length > 0 && (
                          <div className="bg-slate-50 rounded-xl p-2.5 max-h-28 overflow-y-auto space-y-1 text-xs border border-slate-100">
                            {tbl.activeOrder.items.map((it) => (
                              <div key={it.order_item_id} className="flex justify-between gap-2 text-slate-700">
                                <span className="truncate">
                                  <b>{it.quantity}×</b> {it.menuItem?.name || "Item"}
                                </span>
                                <span className="text-[10px] uppercase text-slate-400 shrink-0">
                                  {it.item_status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-between text-base pt-2 border-t border-slate-100 font-bold">
                          <span className="text-slate-800">Total Due:</span>
                          <span className="font-black text-lg" style={{ color: primary }}>
                            {money(tbl.activeOrder.total_amount)}
                          </span>
                        </div>
                      </div>
                    ) : isOccupied ? (
                      <div className="py-6 text-center text-xs text-amber-600">
                        Table marked occupied without an active order.
                      </div>
                    ) : (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Table is currently empty and ready for guests.
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    {isOccupied ? (
                      <>
                        {tbl.activeOrder && (
                          <button
                            type="button"
                            onClick={() => openTransferModal(tbl)}
                            className="w-full h-10 border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ArrowRightLeft className="size-3.5" /> Transfer Items to Table...
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openClearModal(tbl)}
                          className="w-full h-11 font-bold text-sm rounded-xl flex items-center justify-center gap-2 text-white transition-all hover:opacity-90 shadow-sm cursor-pointer"
                          style={{
                            backgroundColor: isBillRequested ? "#f59e0b" : primary,
                          }}
                        >
                          <CheckCircle className="size-4" /> Clear Table...
                        </button>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`/${tbl.qr_code}`}
                          target="_blank"
                          rel="noreferrer"
                          className="h-10 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-xl flex items-center justify-center gap-1 transition-colors"
                        >
                          Test Scan ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => setCurrentTab("qr")}
                          className="h-10 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <QrCode className="size-3.5" /> View QR
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add Extra Table Modal */}
      {addTableOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Add Extra Table</h2>
                <p className="text-xs text-slate-500">Creates a new table in the database with its own fixed QR URL.</p>
              </div>
              <button onClick={() => setAddTableOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleAddExtraTable} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Table Number (leave blank for Table {tables.length + 1})
                </label>
                <input
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  placeholder={`e.g. ${tables.length + 1} or Extra-1`}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Capacity (seats)</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={newTableCapacity}
                    onChange={(e) => setNewTableCapacity(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Location (optional)</label>
                  <input
                    value={newTableLocation}
                    onChange={(e) => setNewTableLocation(e.target.value)}
                    placeholder="e.g. Patio"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddTableOpen(false)}
                  className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingTable}
                  className="flex-1 h-10 rounded-xl text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: primary }}
                >
                  {addingTable ? "Adding..." : "Add Table"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clear Table Modal */}
      {clearTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Clear Table {clearTarget.table_number}</h2>
                <p className="text-xs text-slate-500">
                  Choose why this table is being cleared. This updates the database immediately.
                </p>
              </div>
              <button onClick={() => setClearTarget(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmClear} className="mt-4 space-y-4">
              <div className="space-y-2">
                {CLEAR_REASONS.map((r) => {
                  const Icon = r.icon;
                  const selected = clearReason === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setClearReason(r.id)}
                      className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                        selected
                          ? "border-2 bg-slate-50"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                      style={selected ? { borderColor: primary } : undefined}
                    >
                      <div
                        className="size-8 rounded-lg grid place-items-center shrink-0 mt-0.5 bg-slate-100 text-slate-700"
                        style={selected ? { backgroundColor: primary, color: "#fff" } : undefined}
                      >
                        <Icon className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{r.label}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {r.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{r.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Staff Note (optional)</label>
                <input
                  value={clearNote}
                  onChange={(e) => setClearNote(e.target.value)}
                  placeholder="e.g. Approved by Manager, or Paid via external card terminal"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-400"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClearTarget(null)}
                  className="flex-1 h-11 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={clearing}
                  className="flex-1 h-11 rounded-xl text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: primary }}
                >
                  {clearing ? "Clearing..." : `Confirm Clear Table ${clearTarget.table_number}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Items Modal */}
      {transferSource && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Transfer Items from Table {transferSource.table_number}
                </h2>
                <p className="text-xs text-slate-500">
                  Move all or selected items to another table. Updates database, kitchen & customer screens.
                </p>
              </div>
              <button onClick={() => setTransferSource(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmTransfer} className="mt-4 space-y-4">
              {/* Destination table selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Destination Table *
                </label>
                <select
                  value={transferTargetId}
                  onChange={(e) => setTransferTargetId(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold outline-none focus:border-slate-400"
                >
                  {tables
                    .filter((t) => t.table_id !== transferSource.table_id)
                    .map((t) => (
                      <option key={t.table_id} value={t.table_id}>
                        Table {t.table_number} —{" "}
                        {t.activeOrder ? "Occupied (Merge into active order)" : "Available"}
                      </option>
                    ))}
                </select>
              </div>

              {/* Items selection */}
              {transferSource.activeOrder && transferSource.activeOrder.items.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Items to Transfer ({selectedItemIds.length}/{transferSource.activeOrder.items.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const all = transferSource.activeOrder!.items.map((i) => i.order_item_id);
                        setSelectedItemIds(selectedItemIds.length === all.length ? [] : all);
                      }}
                      className="text-xs font-semibold hover:underline cursor-pointer"
                      style={{ color: primary }}
                    >
                      {selectedItemIds.length === transferSource.activeOrder.items.length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {transferSource.activeOrder.items.map((it) => {
                      const checked = selectedItemIds.includes(it.order_item_id);
                      return (
                        <label
                          key={it.order_item_id}
                          className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer text-sm"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItemSelection(it.order_item_id)}
                              className="rounded border-slate-300"
                            />
                            <span className="truncate font-medium text-slate-800">
                              <b>{it.quantity}×</b> {it.menuItem?.name || "Item"}
                            </span>
                          </div>
                          <span className="text-xs font-mono text-slate-500 shrink-0">
                            {money(parseFloat(String(it.subtotal || 0)))}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferSource(null)}
                  className="flex-1 h-11 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferring || !transferTargetId}
                  className="flex-1 h-11 rounded-xl text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: primary }}
                >
                  {transferring
                    ? "Transferring..."
                    : `Transfer to Table ${
                        tables.find((t) => String(t.table_id) === transferTargetId)?.table_number || ""
                      }`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
