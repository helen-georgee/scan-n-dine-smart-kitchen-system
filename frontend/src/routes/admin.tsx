import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  UtensilsCrossed,
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  FolderPlus,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  Copy,
  ExternalLink,
  ChefHat,
  DollarSign,
  ShieldCheck,
  X,
} from "lucide-react";
import { money } from "@/lib/store";
import { API_BASE } from "@/lib/config";
import { OrderHistory } from "@/components/OrderHistory";
import { TableQRCodesPanel, type TableRecord } from "@/components/TableQRCodesPanel";
import { History, BookOpen, QrCode } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin Portal — Staff Only" }],
  }),
  component: AdminScreen,
});

type MenuItemAdmin = {
  menuItemId: number;
  name: string;
  description: string;
  category: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  preparationTime?: number;
  calories?: number;
  isVegetarian?: boolean;
  isSpicy?: boolean;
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

function AdminScreen() {
  const [token, setToken] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const urlToken = new URLSearchParams(window.location.search).get("token");
      return urlToken || sessionStorage.getItem("scanndine_staff_admin_token") || "";
    }
    return "";
  });

  const [staffInfo, setStaffInfo] = useState<RestaurantStaffInfo | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [manualTokenInput, setManualTokenInput] = useState("");

  const [items, setItems] = useState<MenuItemAdmin[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [adminTab, setAdminTab] = useState<"menu" | "tables" | "history">("menu");

  const primary = staffInfo?.primaryColor || "#EE7D00";
  const secondary = staffInfo?.secondaryColor || "#9A4222";

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemAdmin | null>(null);

  // Form states
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formImage, setFormImage] = useState("");
  const [formPrepTime, setFormPrepTime] = useState("12");
  const [formIsSpicy, setFormIsSpicy] = useState(false);
  const [formIsVeg, setFormIsVeg] = useState(false);
  const [newCatModal, setNewCatModal] = useState(false);
  const [newCatInput, setNewCatInput] = useState("");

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
        if (data.data?.role !== "admin") {
          setStaffInfo(null);
          toast.error("Admin access token required");
        } else {
          setStaffInfo(data.data);
          sessionStorage.setItem("scanndine_staff_admin_token", tok.trim());
        }
      } else {
        setStaffInfo(null);
        toast.error("Unauthorized admin token");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error validating admin token");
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

  const fetchMenu = async () => {
    if (!staffInfo) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/r/${staffInfo.slug}/menu`);
      const data = await res.json();
      if (data?.data?.menuItems) {
        setItems(data.data.menuItems);
        const distinctCats = Array.from(new Set(data.data.menuItems.map((m: any) => m.category))) as string[];
        setCategories(distinctCats);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load menu items");
    } finally {
      setLoading(false);
    }
  };

  const fetchTables = async () => {
    if (!staffInfo) return;
    try {
      const res = await fetch(`${API_BASE}/admin/tables`, {
        headers: { "x-staff-token": staffInfo.token },
      });
      if (res.ok) {
        const data = await res.json();
        setTables(data?.data?.tables || []);
      }
    } catch (err) {
      console.error("Failed to load tables:", err);
    }
  };

  useEffect(() => {
    if (staffInfo) {
      fetchMenu();
      fetchTables();
    }
  }, [staffInfo]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormDesc("");
    setFormCategory(categories[0] || "Chicken");
    setFormPrice("");
    setFormImage("/images/menu/placeholder.jpg");
    setFormPrepTime("12");
    setFormIsSpicy(false);
    setFormIsVeg(false);
    setIsModalOpen(true);
  };

  const openEditModal = (item: MenuItemAdmin) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormDesc(item.description || "");
    setFormCategory(item.category);
    setFormPrice(String(item.price));
    setFormImage(item.imageUrl || "");
    setFormPrepTime(String(item.preparationTime || 12));
    setFormIsSpicy(!!item.isSpicy);
    setFormIsVeg(!!item.isVegetarian);
    setIsModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPrice || !staffInfo) {
      toast.error("Name and price are required");
      return;
    }

    const payload = {
      name: formName.trim(),
      description: formDesc.trim(),
      category: formCategory.trim(),
      price: parseFloat(formPrice),
      imageUrl: formImage.trim() || "/images/menu/placeholder.jpg",
      preparationTime: parseInt(formPrepTime, 10) || 12,
      isSpicy: formIsSpicy,
      isVegetarian: formIsVeg,
    };

    try {
      if (editingItem) {
        const res = await fetch(`${API_BASE}/admin/menu/${editingItem.menuItemId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-staff-token": staffInfo.token,
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          toast.success(`Updated "${formName}" successfully!`);
          setIsModalOpen(false);
          fetchMenu();
        } else {
          const err = await res.json();
          toast.error(err.message || "Failed to update item");
        }
      } else {
        const res = await fetch(`${API_BASE}/admin/menu`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-staff-token": staffInfo.token,
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          toast.success(`Added "${formName}" to menu!`);
          setIsModalOpen(false);
          fetchMenu();
        } else {
          const err = await res.json();
          toast.error(err.message || "Failed to create item");
        }
      }
    } catch (err) {
      console.error(err);
      toast.error("Error saving menu item");
    }
  };

  const handleDeleteItem = async (itemId: number, name: string) => {
    if (!staffInfo || !confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const res = await fetch(`${API_BASE}/admin/menu/${itemId}`, {
        method: "DELETE",
        headers: { "x-staff-token": staffInfo.token },
      });

      if (res.ok) {
        toast.success(`Deleted "${name}"`);
        fetchMenu();
      } else {
        toast.error("Failed to delete item");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deleting item");
    }
  };

  const handleToggleAvailability = async (itemId: number, currentAvailable: boolean) => {
    if (!staffInfo) return;
    try {
      const res = await fetch(`${API_BASE}/admin/menu/${itemId}/toggle`, {
        method: "PATCH",
        headers: { "x-staff-token": staffInfo.token },
      });

      if (res.ok) {
        toast.success(currentAvailable ? "Item marked Out of Stock" : "Item marked In Stock");
        fetchMenu();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      setCategories([...categories, trimmed]);
      setFormCategory(trimmed);
      toast.success(`Category "${trimmed}" added!`);
    }
    setNewCatInput("");
    setNewCatModal(false);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Copied ${label} link to clipboard!`);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Verifying admin credentials...</p>
        </div>
      </div>
    );
  }

  if (!staffInfo) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
          <div className="size-14 mx-auto mb-4 rounded-2xl bg-amber-500/10 text-amber-600 grid place-items-center">
            <ShieldCheck className="size-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Admin Portal Locked</h1>
          <p className="text-sm text-slate-500 mb-6">
            This administration panel is restricted to the restaurant owner and managers. Please access via your secure admin link.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              validateToken(manualTokenInput);
            }}
            className="space-y-3 text-left"
          >
            <label className="block text-xs font-semibold text-slate-700">Enter Admin Access Token</label>
            <input
              value={manualTokenInput}
              onChange={(e) => setManualTokenInput(e.target.value)}
              placeholder="e.g. admin-lil-kitchen-9c5d"
              className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              Unlock Admin Portal <ArrowRight className="size-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredItems = items.filter((item) => {
    const matchesCat = activeCategory === "All" || item.category === activeCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:8081";
  const kitchenUrl = `${baseUrl}/kitchen?token=${staffInfo.tokens.kitchen}`;
  const cashierUrl = `${baseUrl}/cashier?token=${staffInfo.tokens.cashier}`;
  const adminUrl = `${baseUrl}/admin?token=${staffInfo.tokens.admin}`;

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
              <UtensilsCrossed className="size-5" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight">Admin & Menu Manager</h1>
              <span
                className="text-[10px] uppercase font-black px-2 py-0.5 rounded text-white"
                style={{ backgroundColor: primary }}
              >
                {staffInfo.name}
              </span>
            </div>
            <p className="text-xs text-slate-500">Live Menu, Pricing & Category Configuration</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={openAddModal}
            className="h-10 px-4 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all shadow-xs hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: primary }}
          >
            <Plus className="size-4" /> Add Item
          </button>
          <button
            onClick={() => setNewCatModal(true)}
            className="h-10 px-3.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderPlus className="size-4" /> Add Category
          </button>
          <a
            href={kitchenUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-2 rounded-lg flex items-center gap-1"
          >
            Kitchen KDS <ExternalLink className="size-3" />
          </a>
          <a
            href={cashierUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-2 rounded-lg flex items-center gap-1"
          >
            Cashier <ExternalLink className="size-3" />
          </a>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Terminal Links Card (Un-guessable staff URLs) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Secure Staff Terminal URLs</h2>
              <p className="text-xs text-slate-500">
                These URLs contain un-guessable cryptographic tokens specific to {staffInfo.name}. Share them only with your staff tablets.
              </p>
            </div>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              Active & Protected
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Kitchen Link */}
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <ChefHat className="size-4" style={{ color: primary }} />
                <span className="text-xs font-bold text-slate-800">Kitchen Display (KDS)</span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 truncate mb-3">{kitchenUrl}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => copyToClipboard(kitchenUrl, "Kitchen")}
                  className="flex-1 h-8 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center justify-center gap-1.5"
                >
                  <Copy className="size-3.5" /> Copy Link
                </button>
                <a
                  href={kitchenUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="size-8 bg-white border border-slate-200 rounded-lg grid place-items-center text-slate-600 hover:bg-slate-100"
                  title="Open Kitchen"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>

            {/* Cashier Link */}
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <DollarSign className="size-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-800">Cashier Terminal</span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 truncate mb-3">{cashierUrl}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => copyToClipboard(cashierUrl, "Cashier")}
                  className="flex-1 h-8 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center justify-center gap-1.5"
                >
                  <Copy className="size-3.5" /> Copy Link
                </button>
                <a
                  href={cashierUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="size-8 bg-white border border-slate-200 rounded-lg grid place-items-center text-slate-600 hover:bg-slate-100"
                  title="Open Cashier"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>

            {/* Admin Link */}
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-1.5">
                <ShieldCheck className="size-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800">Admin Portal</span>
              </div>
              <p className="font-mono text-[11px] text-slate-500 truncate mb-3">{adminUrl}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => copyToClipboard(adminUrl, "Admin")}
                  className="flex-1 h-8 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center justify-center gap-1.5"
                >
                  <Copy className="size-3.5" /> Copy Link
                </button>
                <a
                  href={adminUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="size-8 bg-white border border-slate-200 rounded-lg grid place-items-center text-slate-600 hover:bg-slate-100"
                  title="Open Admin"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="flex items-center gap-3 border-b border-slate-200 pb-2 flex-wrap">
          <button
            onClick={() => setAdminTab("menu")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer"
            style={{
              backgroundColor: adminTab === "menu" ? primary : "transparent",
              color: adminTab === "menu" ? "#ffffff" : "#475569",
              border: adminTab === "menu" ? "none" : "1px solid #e2e8f0",
            }}
          >
            <BookOpen className="size-4" />
            Menu Management
          </button>

          <button
            onClick={() => setAdminTab("tables")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer"
            style={{
              backgroundColor: adminTab === "tables" ? primary : "transparent",
              color: adminTab === "tables" ? "#ffffff" : "#475569",
              border: adminTab === "tables" ? "none" : "1px solid #e2e8f0",
            }}
          >
            <QrCode className="size-4" />
            Tables & QR Codes ({tables.length})
          </button>

          <button
            onClick={() => setAdminTab("history")}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer"
            style={{
              backgroundColor: adminTab === "history" ? primary : "transparent",
              color: adminTab === "history" ? "#ffffff" : "#475569",
              border: adminTab === "history" ? "none" : "1px solid #e2e8f0",
            }}
          >
            <History className="size-4" />
            Order History & Logs
          </button>
        </div>

        {adminTab === "tables" ? (
          <TableQRCodesPanel
            tables={tables}
            token={staffInfo.token}
            primaryColor={primary}
            isAdmin={true}
            onRefresh={fetchTables}
          />
        ) : adminTab === "history" ? (
          <div className="bg-slate-900 rounded-3xl p-6 shadow-sm">
            <OrderHistory
              token={staffInfo.token}
              restaurantId={staffInfo.restaurantId}
              isAdmin={true}
              primaryColor={primary}
              secondaryColor={secondary}
            />
          </div>
        ) : (
          <>
        {/* Controls: Search + Categories */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-3 size-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
            {["All", ...categories].map((c) => (
              <button
                key={c}
                onClick={() => setActiveCategory(c)}
                className="h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-all"
                style={{
                  backgroundColor: activeCategory === c ? primary : "#ffffff",
                  color: activeCategory === c ? "#ffffff" : "#475569",
                  borderColor: activeCategory === c ? primary : "#e2e8f0",
                  borderWidth: 1,
                  fontWeight: activeCategory === c ? 700 : 500,
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Items Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">
              Menu Items ({filteredItems.length})
            </span>
            <button
              onClick={fetchMenu}
              className="text-slate-400 hover:text-slate-600 text-xs flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-400">Loading menu...</div>
          ) : filteredItems.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">No menu items found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <div
                  key={item.menuItemId}
                  className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <img
                      src={item.imageUrl || "/images/menu/placeholder.jpg"}
                      alt={item.name}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/images/lil-kitchen-logo.jpg";
                      }}
                      className="size-12 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{item.name}</h3>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {item.category}
                        </span>
                        {item.isSpicy && <span className="text-xs">🌶</span>}
                        {item.isVegetarian && <span className="text-xs">🌱</span>}
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {item.description || "No description"}
                      </p>
                    </div>
                  </div>

                  {/* Price & Status */}
                  <div className="flex items-center gap-6 shrink-0">
                    <span className="text-sm font-black tabular text-slate-900">
                      {money(item.price)}
                    </span>

                    {/* Stock status toggle */}
                    <button
                      onClick={() => handleToggleAvailability(item.menuItemId, item.isAvailable)}
                      className={`h-7 px-2.5 rounded-full text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        item.isAvailable
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "bg-red-50 text-red-700 hover:bg-red-100"
                      }`}
                      title="Click to toggle in-stock / out-of-stock"
                    >
                      {item.isAvailable ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                      {item.isAvailable ? "In Stock" : "Out of Stock"}
                    </button>

                    {/* Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(item)}
                        className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                        title="Edit dish"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteItem(item.menuItemId, item.name)}
                        className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Delete dish"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        </>
        )}
      </main>

      {/* Edit / Add Item Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                {editingItem ? `Edit: ${editingItem.name}` : "Add New Menu Item"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="py-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dish Name *</label>
                <input
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. The Classic Burger"
                  required
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Ingredients, toppings, preparation..."
                  rows={2}
                  className="w-full p-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500 bg-white cursor-pointer"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Price (EGP) *</label>
                  <input
                    type="number"
                    step="0.5"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="180"
                    required
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Image URL / Path</label>
                  <input
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    placeholder="/images/menu/1.jpg"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Prep Time (mins)</label>
                  <input
                    type="number"
                    value={formPrepTime}
                    onChange={(e) => setFormPrepTime(e.target.value)}
                    placeholder="12"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formIsSpicy}
                    onChange={(e) => setFormIsSpicy(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                  />
                  🌶 Spicy
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formIsVeg}
                    onChange={(e) => setFormIsVeg(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                  />
                  🌱 Vegetarian
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg text-white text-xs font-bold transition-all shadow-xs hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: primary }}
                >
                  Save Dish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add New Category Modal */}
      {newCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-900 mb-2">Create New Category</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter a new menu section name (e.g., "Desserts", "Signature Bowls").
            </p>
            <input
              autoFocus
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              placeholder="Category name"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-amber-500 mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setNewCatModal(false)}
                className="h-9 px-3.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAddCategory}
                disabled={!newCatInput.trim()}
                className="h-9 px-4 rounded-lg text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: primary }}
              >
                Add Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
