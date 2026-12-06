import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";
import { toast } from "sonner";
import { CheckCircle, RefreshCw, DollarSign, Lock, ArrowRight, UtensilsCrossed, History, LayoutGrid } from "lucide-react";
import { OrderHistory } from "@/components/OrderHistory";
import { money } from "@/lib/store";
import { API_BASE } from "@/lib/config";

export const Route = createFileRoute("/cashier")({
  head: () => ({
    meta: [{ title: "Cashier Dashboard — Staff Only" }],
  }),
  component: CashierScreen,
});

type TableData = {
  table_id: number;
  table_number: string;
  capacity: number;
  status: "available" | "occupied" | "reserved";
  activeOrder?: {
    order_id: number;
    order_number: string;
    status: string;
    payment_status: string;
    total_amount: number;
    itemCount: number;
  };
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
  const [currentTab, setCurrentTab] = useState<"floor" | "history">("floor");

  const primary = staffInfo?.primaryColor || "#EE7D00";
  const secondary = staffInfo?.secondaryColor || "#9A4222";

  // Validate staff token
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
        setStaffInfo(data.data);
        sessionStorage.setItem("scanndine_staff_cashier_token", tok.trim());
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

  const fetchTablesAndOrders = async () => {
    if (!staffInfo) return;
    try {
      setLoading(true);
      const ordersRes = await fetch(
        `${API_BASE}/orders?status=pending,confirmed,preparing,ready,served&restaurant_id=${staffInfo.restaurantId}`,
        {
          headers: { "x-staff-token": staffInfo.token },
        }
      );
      const ordersData = await ordersRes.json();
      const activeOrders = ordersData?.data?.orders || [];

      // Generate 6 tables
      const generatedTables: TableData[] = Array.from({ length: 6 }, (_, i) => {
        const tableNum = String(i + 1);
        const order = activeOrders.find((o: any) => String(o.table?.table_number || o.table_id) === tableNum);

        return {
          table_id: i + 1,
          table_number: tableNum,
          capacity: 4,
          status: order ? "occupied" : "available",
          activeOrder: order
            ? {
                order_id: order.order_id,
                order_number: order.order_number,
                status: order.status,
                payment_status: order.payment_status || "pending",
                total_amount: parseFloat(order.total_amount || 0),
                itemCount: order.items?.reduce((sum: number, it: any) => sum + (it.quantity || 1), 0) || 0,
              }
            : undefined,
        };
      });

      setTables(generatedTables);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!staffInfo) return;

    fetchTablesAndOrders();

    const socket = getSocket();
    socket.emit("join-cashier", { restaurantId: staffInfo.restaurantId });

    const handleCashRequest = (data: any) => {
      toast.warning(`🔔 Bill Requested for Table ${data.tableNumber}!`, { duration: 8000 });
      fetchTablesAndOrders();
    };

    const handleNewOrder = () => fetchTablesAndOrders();
    const handleOrderCompleted = () => fetchTablesAndOrders();

    socket.on("cash-payment-requested", handleCashRequest);
    socket.on("new-order", handleNewOrder);
    socket.on("order-completed", handleOrderCompleted);

    const interval = setInterval(fetchTablesAndOrders, 10000);

    return () => {
      socket.off("cash-payment-requested", handleCashRequest);
      socket.off("new-order", handleNewOrder);
      socket.off("order-completed", handleOrderCompleted);
      clearInterval(interval);
    };
  }, [staffInfo]);

  const clearTable = async (orderId: number, tableNumber: string) => {
    if (!staffInfo) return;
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/complete`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": staffInfo.token,
        },
        body: JSON.stringify({}),
      });

      if (res.ok) {
        toast.success(`Table ${tableNumber} marked paid and cleared!`);
        fetchTablesAndOrders();
      } else {
        const err = await res.json();
        toast.error(err.message || "Failed to clear table");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error while completing order");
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
  const occupiedCount = tables.filter((t) => t.status === "occupied").length;

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col"
      style={{
        "--theme-primary": primary,
        "--theme-secondary": secondary,
      } as React.CSSProperties}
    >
      {/* Top Bar with Restaurant Theming */}
      <header className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between shadow-xs">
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
            <p className="text-xs text-slate-500">Floor Management & Bill Settlements</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
              Occupied: <b>{occupiedCount}/6</b>
            </span>
            {billRequestedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 animate-pulse">
                🔔 Bills Pending: <b>{billRequestedCount}</b>
              </span>
            )}
          </div>
          <button
            onClick={fetchTablesAndOrders}
            className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
            title="Refresh"
          >
            <RefreshCw className="size-4" />
          </button>
          <Link
            to={`/kitchen?token=${staffInfo.tokens.kitchen}`}
            className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 rounded-md hover:border-slate-400"
          >
            Kitchen →
          </Link>
          <Link
            to={`/admin?token=${staffInfo.tokens.admin}`}
            className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 rounded-md hover:border-slate-400"
          >
            Admin →
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6">
        {currentTab === "history" ? (
          <div className="max-w-6xl mx-auto">
            <OrderHistory
              token={staffInfo.token}
              restaurantId={staffInfo.restaurantId}
              isAdmin={false}
              primaryColor={primary}
              secondaryColor={secondary}
            />
          </div>
        ) : loading ? (
          <div className="grid place-items-center h-64 text-slate-400">Loading tables...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tables.map((tbl) => {
              const isOccupied = tbl.status === "occupied";
              const isBillRequested = tbl.activeOrder?.payment_status === "processing";

              return (
                <div
                  key={tbl.table_id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm transition-all flex flex-col justify-between ${
                    isBillRequested
                      ? "border-amber-400 ring-2 ring-amber-300 bg-amber-50/20"
                      : isOccupied
                      ? "border-slate-300"
                      : "border-slate-200 opacity-80"
                  }`}
                >
                  {/* Card Header */}
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-2xl font-black text-slate-900">Table {tbl.table_number}</span>
                        <p className="text-xs text-slate-400 mt-0.5">Capacity: {tbl.capacity} seats</p>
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
                          Dining ({tbl.activeOrder?.status})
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
                        <div className="flex justify-between text-base pt-2 border-t border-slate-100 font-bold">
                          <span className="text-slate-800">Total Due:</span>
                          <span className="font-black text-lg" style={{ color: primary }}>
                            {money(tbl.activeOrder.total_amount)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Table is currently empty and ready for guests.
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100">
                    {isOccupied && tbl.activeOrder ? (
                      <button
                        onClick={() => clearTable(tbl.activeOrder!.order_id, tbl.table_number)}
                        className="w-full h-11 font-bold text-sm rounded-xl flex items-center justify-center gap-2 text-white transition-all hover:opacity-90 shadow-sm"
                        style={{
                          backgroundColor: isBillRequested ? "#f59e0b" : primary,
                        }}
                      >
                        <CheckCircle className="size-4" /> Clear Table / Paid
                      </button>
                    ) : (
                      <a
                        href={`/table-lil-kitchen-${tbl.table_number}-c8d7`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full h-10 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      >
                        Simulate Customer Scan ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
