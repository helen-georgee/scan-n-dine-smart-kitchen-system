import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  Clock,
  Receipt,
  Users,
  Search,
  RefreshCw,
  CheckCircle,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { getSocket } from "@/lib/socket";
import { API_BASE } from "@/lib/config";

export type CompletedOrderItem = {
  order_item_id: number;
  quantity: number;
  unit_price: number | string;
  subtotal: number | string;
  special_instructions?: string;
  menuItem?: {
    name: string;
    category: string;
  };
};

export type CompletedOrder = {
  order_id: number;
  order_number: string;
  table_id: number;
  restaurant_id: number;
  status: string;
  subtotal: number | string;
  tax_amount: number | string;
  service_charge: number | string;
  discount_amount?: number | string;
  total_amount: number | string;
  payment_status: string;
  clear_reason?: string | null;
  cleared_by?: string | null;
  created_at: string;
  completed_at?: string;
  special_instructions?: string;
  table?: {
    table_id: number;
    table_number: string;
    location?: string;
  };
  guests?: Array<{
    guest_name: string;
    joined_at: string;
  }>;
  items?: CompletedOrderItem[];
};

interface OrderHistoryProps {
  token: string;
  restaurantId?: number;
  isAdmin?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
}

export function OrderHistory({
  token,
  restaurantId,
  isAdmin = false,
  primaryColor = "#EE7D00",
}: OrderHistoryProps) {
  const [orders, setOrders] = useState<CompletedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [searchTable, setSearchTable] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const fetchHistory = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders?status=completed,cancelled`, {
        headers: {
          "x-staff-token": token,
        },
      });
      if (res.ok) {
        const json = await res.json();
        const list: CompletedOrder[] = json.data?.orders || [];
        // Sort by completed_at or created_at descending (newest first)
        list.sort((a, b) => {
          const tA = new Date(a.completed_at || a.created_at).getTime();
          const tB = new Date(b.completed_at || b.created_at).getTime();
          return tB - tA;
        });
        setOrders(list);
      } else {
        toast.error("Failed to load completed orders history");
      }
    } catch (err) {
      console.error("Fetch history error:", err);
      toast.error("Network error loading history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();

    const socket = getSocket();

    const handleRefresh = () => {
      fetchHistory();
    };

    socket.on("order-completed", handleRefresh);
    socket.on("history-deleted", handleRefresh);

    return () => {
      socket.off("order-completed", handleRefresh);
      socket.off("history-deleted", handleRefresh);
    };
  }, [token]);

  const handleDelete = async (orderId: number) => {
    if (!token || !isAdmin) return;
    try {
      setDeletingId(orderId);
      const res = await fetch(`${API_BASE}/orders/${orderId}`, {
        method: "DELETE",
        headers: {
          "x-staff-token": token,
        },
      });

      if (res.ok) {
        toast.success(`Order #${orderId} deleted from history`);
        setOrders((prev) => prev.filter((o) => o.order_id !== orderId));
        setConfirmDeleteId(null);
        if (expandedOrderId === orderId) {
          setExpandedOrderId(null);
        }
      } else {
        const json = await res.json();
        toast.error(json.message || "Failed to delete order from history");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deleting order from history");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (!searchTable.trim()) return true;
    const q = searchTable.toLowerCase().trim();
    const tableNum = String(o.table?.table_number || o.table_id).toLowerCase();
    const orderNum = String(o.order_number || o.order_id).toLowerCase();
    return tableNum.includes(q) || orderNum.includes(q);
  });

  // Calculate summary stats (only sum paid completed orders in revenue)
  const totalRevenue = filteredOrders.reduce(
    (sum, o) =>
      o.status === "completed" && o.payment_status === "completed"
        ? sum + (parseFloat(String(o.total_amount)) || 0)
        : sum,
    0
  );

  const REASON_LABELS: Record<string, string> = {
    paid_cash: "Paid Cash",
    paid_external: "Paid External",
    comped: "Comped",
    walkout: "Walkout",
    junk_scan: "Junk Scan",
    wrong_table: "Wrong Table",
    quick_reset: "Quick Reset",
    changed_mind: "Changed Mind",
    test_order: "Test Order",
    transferred: "Transferred",
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return "—";
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "—";
    }
  };

  const formatDate = (isoString?: string) => {
    if (!isoString) return "—";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const calculateDuration = (startIso?: string, endIso?: string) => {
    if (!startIso || !endIso) return null;
    try {
      const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
      const mins = Math.max(1, Math.round(diffMs / 60000));
      if (mins < 60) return `${mins}m`;
      const hrs = Math.floor(mins / 60);
      const rem = mins % 60;
      return `${hrs}h ${rem}m`;
    } catch {
      return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & KPI Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
        {/* Left: Search & Filter */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search table or order #..."
              value={searchTable}
              onChange={(e) => setSearchTable(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
            />
          </div>
          <button
            onClick={fetchHistory}
            disabled={loading}
            className="p-2.5 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-300 transition-colors"
            title="Refresh history"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Right: Quick KPI badges */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="bg-slate-950/80 border border-slate-800 px-3.5 py-1.5 rounded-xl flex items-center gap-2">
            <CheckCircle className="size-4 text-emerald-400" />
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400 leading-none">
                Completed
              </p>
              <p className="text-sm font-black text-white leading-none mt-1">
                {filteredOrders.length} tables
              </p>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 px-3.5 py-1.5 rounded-xl flex items-center gap-2">
            <Receipt className="size-4" style={{ color: primaryColor }} />
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400 leading-none">
                Total Revenue
              </p>
              <p
                className="text-sm font-black leading-none mt-1"
                style={{ color: primaryColor }}
              >
                {totalRevenue.toFixed(2)} EGP
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="p-12 text-center text-slate-400">
          <RefreshCw className="size-6 animate-spin mx-auto mb-2 text-slate-500" />
          <p className="text-sm">Loading order history...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30">
          <Receipt className="size-10 mx-auto mb-3 text-slate-600" />
          <h3 className="text-base font-bold text-slate-200">
            No completed orders found
          </h3>
          <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
            Tables will appear here automatically as soon as their bill is paid and
            cleared at the cashier.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const isExpanded = expandedOrderId === order.order_id;
            const tableNum = order.table?.table_number || order.table_id;
            const timeIn = formatTime(order.created_at);
            const timeOut = formatTime(order.completed_at);
            const orderDate = formatDate(order.created_at);
            const duration = calculateDuration(
              order.created_at,
              order.completed_at
            );
            const total = parseFloat(String(order.total_amount) || "0").toFixed(2);
            const guestsList = order.guests || [];
            const itemsList = order.items || [];
            const isDeleting = deletingId === order.order_id;
            const isConfirmingDelete = confirmDeleteId === order.order_id;

            return (
              <div
                key={order.order_id}
                className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm transition-all hover:border-slate-700"
              >
                {/* Main Card Header (Click to expand) */}
                <div
                  onClick={() =>
                    setExpandedOrderId(isExpanded ? null : order.order_id)
                  }
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer select-none bg-slate-950 hover:bg-slate-900/50 transition-colors"
                >
                  {/* Left: Table & Order Number */}
                  <div className="flex items-center gap-4">
                    <div
                      className="size-12 rounded-xl flex flex-col items-center justify-center font-black text-white shrink-0 shadow-sm"
                      style={{ backgroundColor: `${primaryColor}20`, border: `1.5px solid ${primaryColor}` }}
                    >
                      <span className="text-[10px] font-bold text-slate-300 uppercase leading-none">
                        Tbl
                      </span>
                      <span className="text-lg leading-none mt-0.5" style={{ color: primaryColor }}>
                        {tableNum}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-base">
                          Table {tableNum}
                        </span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          #{order.order_number || order.order_id}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            order.clear_reason === "comped"
                              ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                              : order.status === "cancelled"
                              ? "bg-red-500/20 text-red-300 border border-red-500/30"
                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          }`}
                        >
                          {(order.clear_reason && REASON_LABELS[order.clear_reason]) ||
                            (order.status === "cancelled" ? "Cancelled" : "Paid")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3 text-slate-500" />
                          {orderDate}
                        </span>
                        <span>•</span>
                        <span>{itemsList.length} items</span>
                        {guestsList.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Users className="size-3 text-slate-500" />
                              {guestsList.length} guests
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle: Timing info (Seated, Left, Duration) */}
                  <div className="flex items-center gap-4 sm:gap-6 bg-slate-900/80 border border-slate-800/80 px-4 py-2 rounded-xl text-xs">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-500">
                        Seated (Time In)
                      </p>
                      <p className="font-semibold text-slate-200 mt-0.5 flex items-center gap-1">
                        <Clock className="size-3 text-emerald-400" />
                        {timeIn}
                      </p>
                    </div>

                    <div className="h-6 w-px bg-slate-800" />

                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-500">
                        Left (Time Out)
                      </p>
                      <p className="font-semibold text-slate-200 mt-0.5 flex items-center gap-1">
                        <Clock className="size-3 text-amber-400" />
                        {timeOut}
                      </p>
                    </div>

                    {duration && (
                      <>
                        <div className="h-6 w-px bg-slate-800" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-500">
                            Duration
                          </p>
                          <p className="font-semibold text-blue-400 mt-0.5">
                            {duration}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Right: Total + Expand Button + Admin Delete */}
                  <div className="flex items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/60">
                    <div className="text-right">
                      <p className="text-[10px] uppercase font-bold text-slate-500">
                        Total Paid
                      </p>
                      <p
                        className="text-lg font-black"
                        style={{ color: primaryColor }}
                      >
                        {total} <span className="text-xs">EGP</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Admin Delete Action */}
                      {isAdmin && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="relative"
                        >
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1 bg-red-950 border border-red-800 rounded-lg p-1 animate-in fade-in">
                              <button
                                onClick={() => handleDelete(order.order_id)}
                                disabled={isDeleting}
                                className="px-2 py-1 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
                              >
                                {isDeleting ? "Deleting..." : "Confirm"}
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-slate-300 hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(order.order_id)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-950/40 border border-transparent hover:border-red-900 transition-colors"
                              title="Delete from history (Admin only)"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      )}

                      <button
                        className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        title={isExpanded ? "Collapse" : "View details"}
                      >
                        {isExpanded ? (
                          <ChevronUp className="size-5" />
                        ) : (
                          <ChevronDown className="size-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded Details Pane */}
                {isExpanded && (
                  <div className="border-t border-slate-800 bg-slate-900/40 p-5 space-y-5 animate-in slide-in-from-top-2 duration-200">
                    {/* Guests List */}
                    {guestsList.length > 0 && (
                      <div>
                        <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2 flex items-center gap-1.5">
                          <Users className="size-3.5 text-slate-400" />
                          Seated Guests ({guestsList.length})
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {guestsList.map((g, idx) => (
                            <span
                              key={idx}
                              className="text-xs px-3 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 font-medium"
                            >
                              {g.guest_name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Ordered Items Table */}
                    <div>
                      <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2 flex items-center gap-1.5">
                        <Receipt className="size-3.5 text-slate-400" />
                        Items Ordered ({itemsList.length})
                      </h4>

                      <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden divide-y divide-slate-800/80">
                        {itemsList.map((item) => {
                          const unitP = parseFloat(
                            String(item.unit_price) || "0"
                          ).toFixed(2);
                          const sub = parseFloat(
                            String(item.subtotal) || "0"
                          ).toFixed(2);

                          return (
                            <div
                              key={item.order_item_id}
                              className="p-3 flex items-center justify-between text-sm hover:bg-slate-900/30 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className="size-7 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-xs"
                                  style={{ color: primaryColor }}
                                >
                                  {item.quantity}×
                                </span>
                                <div>
                                  <p className="font-semibold text-slate-200">
                                    {item.menuItem?.name || "Dish"}
                                  </p>
                                  {item.special_instructions && (
                                    <p className="text-xs italic text-amber-400/90 mt-0.5">
                                      "{item.special_instructions}"
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="text-right">
                                <p className="font-bold text-white">
                                  {sub} EGP
                                </p>
                                {item.quantity > 1 && (
                                  <p className="text-[11px] text-slate-500">
                                    {unitP} EGP each
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bill Breakdown Totals */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                      <div className="flex items-center gap-4 flex-wrap">
                        {order.subtotal && (
                          <span>
                            Subtotal:{" "}
                            <b className="text-slate-200">
                              {parseFloat(String(order.subtotal)).toFixed(2)} EGP
                            </b>
                          </span>
                        )}
                        {order.tax_amount && parseFloat(String(order.tax_amount)) > 0 && (
                          <span>
                            Tax:{" "}
                            <b className="text-slate-200">
                              {parseFloat(String(order.tax_amount)).toFixed(2)} EGP
                            </b>
                          </span>
                        )}
                        {order.service_charge &&
                          parseFloat(String(order.service_charge)) > 0 && (
                            <span>
                              Service:{" "}
                              <b className="text-slate-200">
                                {parseFloat(
                                  String(order.service_charge)
                                ).toFixed(2)}{" "}
                                EGP
                              </b>
                            </span>
                          )}
                      </div>

                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Grand Total:</span>
                        <span
                          className="text-base font-black"
                          style={{ color: primaryColor }}
                        >
                          {total} EGP
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
