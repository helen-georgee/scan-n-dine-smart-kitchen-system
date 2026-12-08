import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";
import { toast } from "sonner";
import { ChefHat, CheckCircle2, RefreshCw, Lock, ArrowRight, History } from "lucide-react";
import { API_BASE } from "@/lib/config";
import { OrderHistory } from "@/components/OrderHistory";

export const Route = createFileRoute("/kitchen")({
  head: () => ({
    meta: [{ title: "Kitchen Display System — Staff Only" }],
  }),
  component: KitchenScreen,
});

type KitchenOrder = {
  order_id: number;
  order_number: string;
  table_id: number;
  status: "confirmed" | "preparing" | "ready" | "served";
  created_at: string;
  special_instructions?: string;
  table?: { table_number: string };
  items?: Array<{
    order_item_id: number;
    quantity: number;
    special_instructions?: string;
    menuItem?: { name: string; category: string };
  }>;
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

function KitchenScreen() {
  const [token, setToken] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const urlToken = new URLSearchParams(window.location.search).get("token");
      return urlToken || sessionStorage.getItem("scanndine_staff_kitchen_token") || "";
    }
    return "";
  });

  const [staffInfo, setStaffInfo] = useState<RestaurantStaffInfo | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [manualTokenInput, setManualTokenInput] = useState("");

  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("active");

  const primary = staffInfo?.primaryColor || "#EE7D00";
  const secondary = staffInfo?.secondaryColor || "#9A4222";

  // 1. Validate staff token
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
        sessionStorage.setItem("scanndine_staff_kitchen_token", tok.trim());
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

  // 2. Fetch orders when staffInfo is authenticated
  const fetchOrders = async () => {
    if (!staffInfo) return;
    try {
      setLoadingOrders(true);
      const res = await fetch(`${API_BASE}/orders?status=confirmed,preparing,ready&restaurant_id=${staffInfo.restaurantId}`, {
        headers: { "x-staff-token": staffInfo.token },
      });
      const data = await res.json();
      if (data?.data?.orders) {
        setOrders(data.data.orders);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!staffInfo) return;

    fetchOrders();

    const socket = getSocket();
    socket.emit("join-kitchen", { restaurantId: staffInfo.restaurantId });

    const handleNewOrder = (data: any) => {
      toast.success(`🍳 New Order for Table ${data.tableNumber || "!"}`);
      fetchOrders();
    };

    const handleItemsAdded = (data: any) => {
      toast.info(`🔔 Additional items added to Table ${data.tableNumber}`);
      fetchOrders();
    };

    const handleRefresh = () => fetchOrders();

    socket.on("new-order", handleNewOrder);
    socket.on("order-items-added", handleItemsAdded);
    socket.on("order-updated", handleRefresh);
    socket.on("order-completed", handleRefresh);

    const interval = setInterval(fetchOrders, 10000);

    return () => {
      socket.off("new-order", handleNewOrder);
      socket.off("order-items-added", handleItemsAdded);
      socket.off("order-updated", handleRefresh);
      socket.off("order-completed", handleRefresh);
      clearInterval(interval);
    };
  }, [staffInfo]);

  const updateStatus = async (orderId: number, nextStatus: string) => {
    if (!staffInfo) return;
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-token": staffInfo.token,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        toast.success(`Order #${orderId} moved to ${nextStatus.toUpperCase()}`);
        fetchOrders();
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to update status");
    }
  };

  // If checking authentication
  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Verifying kitchen terminal key...</p>
        </div>
      </div>
    );
  }

  // If Unauthorized (no token or invalid token)
  if (!staffInfo) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl">
          <div className="size-14 mx-auto mb-4 rounded-2xl bg-red-500/10 text-red-400 grid place-items-center">
            <Lock className="size-7" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Kitchen Terminal Locked</h1>
          <p className="text-sm text-slate-400 mb-6">
            This kitchen display is restricted. Customers cannot access this screen. Please open your restaurant's unique staff URL.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              validateToken(manualTokenInput);
            }}
            className="space-y-3 text-left"
          >
            <label className="block text-xs font-semibold text-slate-400">Enter Kitchen Access Token</label>
            <input
              value={manualTokenInput}
              onChange={(e) => setManualTokenInput(e.target.value)}
              placeholder="e.g. kitchen-lil-kitchen-8a4f"
              className="w-full h-11 px-4 rounded-xl border border-slate-700 bg-slate-800 text-sm text-white outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              Unlock Terminal <ArrowRight className="size-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === "active") return o.status !== "served";
    return o.status === filterStatus;
  });

  return (
    <div
      className="min-h-screen bg-slate-900 text-slate-100 flex flex-col"
      style={{
        "--theme-primary": primary,
        "--theme-secondary": secondary,
      } as React.CSSProperties}
    >
      {/* Top Bar with Restaurant Theming */}
      <header className="h-16 border-b border-slate-800 bg-slate-950 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {staffInfo.logoUrl ? (
            <img
              src={staffInfo.logoUrl}
              alt={staffInfo.name}
              className="h-10 w-auto max-w-[120px] object-contain rounded bg-white/5 p-1"
            />
          ) : (
            <div
              className="grid size-10 place-items-center rounded-lg text-white"
              style={{ backgroundColor: primary }}
            >
              <ChefHat className="size-6" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Kitchen Display (KDS)</h1>
              <span
                className="text-[10px] uppercase font-black px-2 py-0.5 rounded text-white"
                style={{ backgroundColor: primary }}
              >
                {staffInfo.name}
              </span>
            </div>
            <p className="text-xs text-slate-400">Live Order Queue & Preparation Pipeline</p>
          </div>
        </div>

        {/* Filter chips & links */}
        <div className="flex items-center gap-2">
          {["active", "confirmed", "preparing", "ready", "history"].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className="h-9 px-3.5 rounded-full text-xs font-semibold capitalize transition-all"
              style={{
                backgroundColor: filterStatus === st ? primary : "#1e293b",
                color: filterStatus === st ? "#ffffff" : "#cbd5e1",
              }}
            >
              {st}
            </button>
          ))}
          <button
            onClick={fetchOrders}
            className="grid size-9 place-items-center rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700"
            title="Refresh"
          >
            <RefreshCw className="size-4" />
          </button>
          <Link
            to={`/cashier?token=${staffInfo.tokens.cashier}`}
            className="text-xs text-slate-300 hover:text-white border border-slate-700 px-3 py-1.5 rounded-md ml-2 hover:border-slate-500"
          >
            Cashier →
          </Link>
          <Link
            to={`/admin?token=${staffInfo.tokens.admin}`}
            className="text-xs text-slate-300 hover:text-white border border-slate-700 px-3 py-1.5 rounded-md hover:border-slate-500"
          >
            Admin →
          </Link>
        </div>
      </header>

      {/* Orders Grid */}
      <main className="flex-1 p-6 overflow-y-auto">
        {filterStatus === "history" ? (
          <div className="max-w-6xl mx-auto">
            <OrderHistory
              token={staffInfo.token}
              restaurantId={staffInfo.restaurantId}
              isAdmin={false}
              primaryColor={primary}
              secondaryColor={secondary}
            />
          </div>
        ) : loadingOrders ? (
          <div className="grid place-items-center h-64 text-slate-400">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <CheckCircle2 className="size-12 mb-3" style={{ color: primary }} />
            <h2 className="text-lg font-semibold text-slate-200">All caught up!</h2>
            <p className="text-sm text-slate-400 mt-1">
              No active orders in the kitchen for <b className="text-white">{staffInfo.name}</b>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredOrders.map((order) => {
              const tableNum = order.table?.table_number || order.table_id;
              const isConfirmed = order.status === "confirmed";
              const isPreparing = order.status === "preparing";
              const isReady = order.status === "ready";

              return (
                <div
                  key={order.order_id}
                  className="flex flex-col rounded-xl border bg-slate-950 p-4 shadow-lg transition-all"
                  style={{
                    borderColor: isConfirmed ? primary : isPreparing ? "#3b82f6" : "#10b981",
                  }}
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <span className="text-2xl font-black text-white">Table {tableNum}</span>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">#{order.order_id}</p>
                    </div>
                    <span
                      className="text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider"
                      style={{
                        backgroundColor: isConfirmed ? `${primary}25` : isPreparing ? "#3b82f625" : "#10b98125",
                        color: isConfirmed ? primary : isPreparing ? "#93c5fd" : "#6ee7b7",
                        borderColor: isConfirmed ? primary : isPreparing ? "#3b82f6" : "#10b981",
                        borderWidth: 1,
                      }}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* Items List */}
                  <div className="flex-1 py-3 space-y-2.5">
                    {order.items?.map((item) => (
                      <div key={item.order_item_id} className="flex items-start gap-2.5">
                        <span
                          className="grid size-6 shrink-0 place-items-center rounded bg-slate-800 text-sm font-black"
                          style={{ color: primary }}
                        >
                          {item.quantity}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-200 leading-snug">
                            {item.menuItem?.name || "Dish"}
                          </p>
                          {item.special_instructions && (
                            <p className="text-xs italic mt-0.5" style={{ color: primary }}>
                              ⚠️ "{item.special_instructions}"
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Progress Button */}
                  <div className="pt-3 border-t border-slate-800">
                    {isConfirmed && (
                      <button
                        onClick={() => updateStatus(order.order_id, "preparing")}
                        className="w-full h-11 text-white font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-all hover:opacity-90"
                        style={{ backgroundColor: primary }}
                      >
                        Start Preparing 🍳
                      </button>
                    )}
                    {isPreparing && (
                      <button
                        onClick={() => updateStatus(order.order_id, "ready")}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
                      >
                        Mark Ready 🔔
                      </button>
                    )}
                    {isReady && (
                      <button
                        onClick={() => updateStatus(order.order_id, "served")}
                        className="w-full h-11 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors"
                      >
                        Mark Served ✓
                      </button>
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
