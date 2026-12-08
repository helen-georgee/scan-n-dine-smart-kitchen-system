import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { getSocket } from "@/lib/socket";
import {
  validateTableQR,
  scanAndJoin,
  getOrderSession,
  addItemToOrder,
  updateOrderItem,
  removeOrderItem,
  submitOrderApi,
  requestPaymentApi,
  fetchRestaurantMenu,
} from "@/lib/api";

import burger from "@/assets/burger.jpg";
import chicken from "@/assets/chicken.jpg";
import matcha from "@/assets/matcha.jpg";
import steak from "@/assets/steak.jpg";

export type Brand = "a" | "b";
export const BRANDS: Record<Brand, { name: string; initials: string; tagline: string }> = {
  a: { name: "Lil kitchen", initials: "LK", tagline: "Crispy Chicken & Crashed Burgers" },
  b: { name: "Ember & Oak", initials: "EO", tagline: "Casual grill" },
};

export type Tag = "Veg" | "Spicy" | "GF";
export type MenuItem = {
  id: string | number;
  name: string;
  desc: string;
  price: number;
  img: string;
  tags: Tag[];
  category: string;
  popular?: boolean;
};

export function getImageForCategory(cat: string) {
  if (cat === "Chicken" || cat === "Tenders") return chicken;
  if (cat === "Crashed Burgers" || cat === "Boxes") return burger;
  if (cat === "Appetizers" || cat === "Sauces") return steak;
  return matcha;
}

const SB = "https://bcqhobxoksscnulekxvs.supabase.co/storage/v1/object/public/menue-images/lil-kitchen/";

export const MENU: MenuItem[] = [
  {"id":1,"name":"The Classic","desc":"Pickles, lettuce, house sauce, american cheese","category":"Chicken","price":160,"tags":[],"popular":true,"img":`${SB}1-classic.jpg`},
  {"id":2,"name":"Ranch","desc":"Lettuce, pickles, ranch sauce","category":"Chicken","price":170,"tags":[],"img":`${SB}2-ranch.jpg`},
  {"id":3,"name":"Buffalo","desc":"Lettuce, pickles, ranch sauce, buffalo sauce","category":"Chicken","price":170,"tags":["Spicy"],"img":`${SB}3-buffalo.jpg`},
  {"id":4,"name":"The Dynamite","desc":"Lettuce, pickles, Dynamite sauce, herbs garlic mayo","category":"Chicken","price":170,"tags":["Spicy"],"img":`${SB}4-dynamite.jpg`},
  {"id":5,"name":"Country Fried Chicken","desc":"Pickles, lettuce, house sauce, country mushroom gravy, swiss cheese","category":"Chicken","price":190,"tags":[],"img":`${SB}5-country%20fried%20chicken.jpg`},
  {"id":6,"name":"Nashville","desc":"Mix slaw, pickles, house sauce, BBQ honey mustard","category":"Chicken","price":190,"tags":["Spicy"],"img":`${SB}6-nashville.jpg`},
  {"id":7,"name":"Hulk","desc":"Pickles, lettuce, herbs garlic mayo","category":"Chicken","price":170,"tags":[],"img":`${SB}7-hulk.jpg`},
  {"id":8,"name":"Cheetos","desc":"Pickles, lettuce, house sauce, melted cheese, cheetos","category":"Chicken","price":180,"tags":[],"img":`${SB}8-cheetos.jpg`},
  {"id":9,"name":"Philly Cheese","desc":"Crashed burger with sautéed peppers, onions & cheese","category":"Crashed Burgers","price":280,"tags":[],"popular":true,"img":`${SB}philly%20cheese.jpg`},
  {"id":10,"name":"Swiss Mushroom","desc":"Pickles, caramelized onions, lil sauce, mushroom sauce, swiss cheese","category":"Crashed Burgers","price":180,"tags":[],"img":`${SB}swiss%20mushroom.jpg`},
  {"id":11,"name":"Cheese Burger","desc":"Pickles, house sauce, caramelized onions, american cheese","category":"Crashed Burgers","price":165,"tags":[],"popular":true,"img":`${SB}cheese%20burger.jpg`},
  {"id":12,"name":"Texas","desc":"Pickles, lil sauce, beef bacon, crispy onions, BBQ honey mustard, american cheese","category":"Crashed Burgers","price":165,"tags":[],"img":`${SB}texas.jpg`},
  {"id":13,"name":"Jack Box","desc":"Mix box with chicken and burgers","category":"Boxes","price":385,"tags":[],"img":`${SB}jack%20box.jpg`},
  {"id":14,"name":"Box 6","desc":"Party box of 6 sliders and fries","category":"Boxes","price":980,"tags":[],"img":`${SB}box%206.jpg`},
  {"id":15,"name":"Joker Box","desc":"Special chef box selection","category":"Boxes","price":365,"tags":[],"img":`${SB}joker%20box.jpg`},
  {"id":16,"name":"Lil Box","desc":"Kids or light meal box","category":"Boxes","price":485,"tags":[],"img":`${SB}queen%20box.jpg`},
  {"id":17,"name":"French Fries","desc":"Crispy golden french fries","category":"Appetizers","price":65,"tags":["Veg"],"popular":true,"img":`${SB}french%20fries.jpg`},
  {"id":18,"name":"Cheese Fries","desc":"French fries topped with hot melted cheddar","category":"Appetizers","price":100,"tags":["Veg"],"img":`${SB}cheese%20fries.jpg`},
  {"id":19,"name":"Cheetos Fries","desc":"Fries loaded with cheese sauce and crushed flamin hot cheetos","category":"Appetizers","price":130,"tags":["Veg"],"img":`${SB}cheetos%20fries.jpg`},
  {"id":20,"name":"Dynamite Fries","desc":"Fries topped with crispy chicken pieces, jalapeños, dynamite sauce & herbs mayo","category":"Appetizers","price":150,"tags":["Spicy"],"popular":true,"img":`${SB}hulk%20chicken%20fries.jpg`},
  {"id":21,"name":"Mozzarella Sticks","desc":"Golden fried mozzarella sticks served with marinara dip","category":"Appetizers","price":90,"tags":["Veg"],"img":steak},
  {"id":22,"name":"Onion Rings","desc":"Crispy battered onion rings served with BBQ sauce","category":"Appetizers","price":80,"tags":["Veg"],"img":steak},
  {"id":23,"name":"3 Pieces Tenders","desc":"Crispy hand-breaded chicken tenders with choice of dipping sauce","category":"Tenders","price":110,"tags":[],"img":`${SB}3%20pcs.jpg`},
  {"id":24,"name":"5 Pieces Tenders","desc":"Crispy hand-breaded chicken tenders with choice of dipping sauce","category":"Tenders","price":160,"tags":[],"popular":true,"img":`${SB}4%20pcs.jpg`},
  {"id":25,"name":"Ranch Sauce","desc":"Creamy house-made buttermilk ranch","category":"Sauces","price":20,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1625944230945-1b7dd3b949ab?w=500&auto=format&fit=crop&q=80"},
  {"id":26,"name":"Buffalo Sauce","desc":"Spicy and tangy classic buffalo sauce","category":"Sauces","price":20,"tags":["Spicy","Veg"],"img":"https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?w=500&auto=format&fit=crop&q=80"},
  {"id":27,"name":"Dynamite Sauce","desc":"Creamy sweet and spicy sauce","category":"Sauces","price":25,"tags":["Spicy","Veg"],"img":"https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=500&auto=format&fit=crop&q=80"},
  {"id":28,"name":"Cheese Sauce","desc":"Rich melted cheddar cheese sauce","category":"Sauces","price":30,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?w=500&auto=format&fit=crop&q=80"},
  {"id":29,"name":"BBQ Sauce","desc":"Smoky sweet barbecue sauce","category":"Sauces","price":20,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1574484284002-952d92456975?w=500&auto=format&fit=crop&q=80"},
  {"id":30,"name":"Herbs Garlic Mayo","desc":"Garlic mayonnaise with fresh herb infusion","category":"Sauces","price":20,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=500&auto=format&fit=crop&q=80"},
  {"id":31,"name":"Coca Cola","desc":"Chilled can (330ml)","category":"Sodas","price":30,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80"},
  {"id":32,"name":"Sprite","desc":"Chilled can (330ml)","category":"Sodas","price":30,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1625772299848-391b6a87d7b3?w=500&auto=format&fit=crop&q=80"},
  {"id":33,"name":"Fanta Orange","desc":"Chilled can (330ml)","category":"Sodas","price":30,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1624517452488-04869289c4ca?w=500&auto=format&fit=crop&q=80"},
  {"id":34,"name":"Mineral Water","desc":"Bottled water (500ml)","category":"Drinks","price":15,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=500&auto=format&fit=crop&q=80"},
  {"id":35,"name":"Vanilla Shake","desc":"Thick creamy vanilla milkshake with whipped cream","category":"Shakes","price":85,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80"},
  {"id":36,"name":"Chocolate Shake","desc":"Rich chocolate milkshake with chocolate drizzle","category":"Shakes","price":90,"tags":["Veg"],"popular":true,"img":"https://images.unsplash.com/photo-1579954115545-a95591f28bfc?w=500&auto=format&fit=crop&q=80"},
  {"id":37,"name":"Lotus Shake","desc":"Caramelized biscoff lotus milkshake","category":"Shakes","price":95,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1586985289688-ca3cf47d3e6e?w=500&auto=format&fit=crop&q=80"},
  {"id":38,"name":"Classic Sundae","desc":"Soft serve ice cream with chocolate or caramel syrup","category":"Sundae","price":55,"tags":["Veg"],"img":"https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500&auto=format&fit=crop&q=80"}
];

export type CartLine = {
  uid: string;
  itemId: string | number;
  guest: string;
  qty: number;
  unit: number;
  notes?: string;
  orderItemId?: number;
};

export type Stage = 0 | 1 | 2 | 3;
export const TAX = 0.14;
export const SERVICE = 0.12;

type RestaurantInfo = {
  restaurantId: number;
  name: string;
  slug: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
};

type Ctx = {
  brand: Brand;
  setBrand: (b: Brand) => void;
  table: string;
  setTable: (t: string) => void;
  token: string;
  tableValid: boolean | null;
  tableError: string | null;
  restaurantInfo: RestaurantInfo | null;
  switchTableToken: (newToken: string) => void;
  guest: string;
  setGuest: (g: string) => void;
  others: string[];
  cart: CartLine[];
  ordered: CartLine[];
  orderId: number | null;
  sessionToken: string | null;
  stage: Stage;
  setStage: (s: Stage) => void;
  payMethod: string;
  setPayMethod: (m: string) => void;
  billRequested: boolean;
  joinTable: (name: string) => Promise<void>;
  add: (line: Omit<CartLine, "uid" | "guest">) => Promise<void>;
  setQty: (uid: string, qty: number) => Promise<void>;
  submit: () => Promise<void>;
  requestBill: () => Promise<void>;
  menu: MenuItem[];
  refreshMenu: () => Promise<void>;
};

const StoreCtx = createContext<Ctx | null>(null);

const STAFF_PATHS = ["/cashier", "/kitchen", "/admin", "/system"];

function parseInitialParams() {
  if (typeof window === "undefined") {
    return { table: "", token: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const pathSegment = window.location.pathname.replace(/^\//, "").split("/")[0];
  const isStaffOrAppRoute =
    !pathSegment ||
    ["menu", "cart", "bill", "status", "receipt", "cashier", "kitchen", "admin", "system"].includes(pathSegment);

  const pathToken = !isStaffOrAppRoute && !STAFF_PATHS.includes(window.location.pathname) ? pathSegment : "";
  const token =
    params.get("token") ||
    pathToken ||
    sessionStorage.getItem("scanndine_current_token") ||
    "";

  let table = "";
  if (token) {
    const match = token.match(/table-[a-z0-9-]+-(\d+)-/i);
    if (match?.[1]) table = match[1];
  }
  return { table, token };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<Brand>("a");
  const initial = useMemo(parseInitialParams, []);
  const [table, setTable] = useState<string>(initial.table);
  const [token, setToken] = useState<string>(initial.token);
  const [tableValid, setTableValid] = useState<boolean | null>(initial.token ? null : false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantInfo | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>(() => liveMenuCache);

  const extractSlug = useCallback(() => {
    if (restaurantInfo?.slug) return restaurantInfo.slug;
    if (token) {
      const match = token.match(/table-([a-z0-9-]+)-\d+/i);
      if (match) return match[1];
    }
    return "lil-kitchen";
  }, [restaurantInfo?.slug, token]);

  const loadLiveMenu = useCallback(async () => {
    try {
      const slug = extractSlug();
      const items = await fetchRestaurantMenu(slug);
      if (Array.isArray(items) && items.length > 0) {
        const mapped: MenuItem[] = items.map((it: any) => {
          const rawImg = it.imageUrl || it.image_url || "";
          const hasImg = rawImg && rawImg.trim() && !rawImg.includes("placeholder");
          return {
            id: it.menuItemId || it.menu_item_id || it.id,
            name: it.name,
            desc: it.description || "",
            price: parseFloat(it.price) || 0,
            img: hasImg ? rawImg.trim() : getImageForCategory(it.category || ""),
            category: it.category || "Main",
            popular: it.displayOrder <= 5 || !!it.popular,
            tags: [
              ...(it.isVegetarian || it.is_vegetarian ? ["Veg" as const] : []),
              ...(it.isSpicy || it.is_spicy ? ["Spicy" as const] : []),
            ],
          };
        });
        liveMenuCache = mapped;
        setMenu(mapped);
      }
    } catch (err) {
      console.warn("Could not load dynamic menu from backend:", err);
    }
  }, [extractSlug]);

  useEffect(() => {
    loadLiveMenu();

    const socket = getSocket();
    socket.on("menu-updated", loadLiveMenu);

    return () => {
      socket.off("menu-updated", loadLiveMenu);
    };
  }, [loadLiveMenu]);

  const [guest, setGuestRaw] = useState<string>(() => {
    if (typeof window !== "undefined" && initial.token) {
      return sessionStorage.getItem(`scanndine_guest_${initial.token}`) || "";
    }
    return "";
  });

  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    if (typeof window !== "undefined" && initial.token) {
      return sessionStorage.getItem(`scanndine_session_${initial.token}`);
    }
    return null;
  });

  const [orderId, setOrderId] = useState<number | null>(() => {
    if (typeof window !== "undefined" && initial.token) {
      const v = sessionStorage.getItem(`scanndine_order_${initial.token}`);
      return v ? parseInt(v, 10) : null;
    }
    return null;
  });

  const [others, setOthers] = useState<string[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [ordered, setOrdered] = useState<CartLine[]>([]);
  const [stage, setStage] = useState<Stage>(0);
  const [payMethod, setPayMethod] = useState("cash");
  const [billRequested, setBillRequested] = useState(false);

  const clearSessionState = useCallback((tok: string) => {
    setCart([]);
    setOrdered([]);
    setOthers([]);
    setGuestRaw("");
    setOrderId(null);
    setSessionToken(null);
    setStage(0);
    setBillRequested(false);
    if (typeof window !== "undefined" && tok) {
      sessionStorage.removeItem(`scanndine_session_${tok}`);
      sessionStorage.removeItem(`scanndine_guest_${tok}`);
      sessionStorage.removeItem(`scanndine_order_${tok}`);
      if (sessionStorage.getItem("scanndine_current_token") === tok) {
        sessionStorage.removeItem("scanndine_current_token");
      }
    }
  }, []);

  const switchTableToken = useCallback(
    (newToken: string) => {
      const trimmed = (newToken || "").trim();
      if (!trimmed) return;
      if (trimmed === token && tableValid !== false) return;

      if (typeof window !== "undefined") {
        sessionStorage.setItem("scanndine_current_token", trimmed);
      }

      setToken(trimmed);
      setTableValid(null);
      setTableError(null);

      const match = trimmed.match(/table-[a-z0-9-]+-(\d+)-/i);
      setTable(match?.[1] || "");

      if (typeof window !== "undefined") {
        const savedGuest = sessionStorage.getItem(`scanndine_guest_${trimmed}`) || "";
        const savedSession = sessionStorage.getItem(`scanndine_session_${trimmed}`);
        const savedOrder = sessionStorage.getItem(`scanndine_order_${trimmed}`);
        setGuestRaw(savedGuest);
        setSessionToken(savedSession);
        setOrderId(savedOrder ? parseInt(savedOrder, 10) : null);
      } else {
        setGuestRaw("");
        setSessionToken(null);
        setOrderId(null);
      }
      setCart([]);
      setOrdered([]);
      setOthers([]);
      setStage(0);
      setBillRequested(false);
    },
    [token, tableValid]
  );

  // Validate table QR token against backend database
  useEffect(() => {
    if (!token) {
      setTableValid(false);
      setTableError(null);
      setTable("");
      return;
    }

    let cancelled = false;
    setTableValid(null);
    setTableError(null);

    validateTableQR(token)
      .then((tbl) => {
        if (cancelled) return;
        setTable(String(tbl.table_number));
        setTableValid(true);
        setTableError(null);
        setRestaurantInfo({
          restaurantId: tbl.restaurant_id,
          name: tbl.restaurant_name,
          slug: tbl.restaurant_slug,
          logoUrl: tbl.logoUrl || tbl.logourl,
          primaryColor: tbl.primaryColor || tbl.primarycolor,
          secondaryColor: tbl.secondaryColor || tbl.secondarycolor,
        });
      })
      .catch((err: any) => {
        if (cancelled) return;
        setTableValid(false);
        setTableError(err.message || "Invalid QR code or table not found");
        clearSessionState(token);
      });

    return () => {
      cancelled = true;
    };
  }, [token, clearSessionState]);

  // Sync state with backend on mount if session exists
  useEffect(() => {
    if (!sessionToken || !token) return;

    sessionStorage.setItem("scanndine_current_token", token);

    // Refresh full session from backend
    getOrderSession(sessionToken)
      .then((data) => {
        if (!data?.order) return;
        const o = data.order;

        // If order was already completed/cancelled/paid, wipe old session so table is fresh
        if (o.status === "completed" || o.status === "cancelled" || o.payment_status === "completed") {
          clearSessionState(token);
          return;
        }
        if (o.order_id) setOrderId(o.order_id);
        if (o.table?.table_number) setTable(String(o.table.table_number));

        // Sync guests
        if (Array.isArray(o.guests)) {
          const companionNames = o.guests
            .map((g: any) => g.guest_name)
            .filter((n: string) => n && n !== (data.currentGuest?.guestName || guest));
          setOthers(companionNames);
        }

        // Sync cart items (pending)
        if (Array.isArray(o.items)) {
          const pendingLines: CartLine[] = o.items.map((it: any) => ({
            uid: String(it.order_item_id),
            orderItemId: it.order_item_id,
            itemId: it.menu_item_id,
            guest: it.addedByGuest?.guest_name || "Guest",
            qty: it.quantity,
            unit: parseFloat(it.unit_price),
            notes: it.special_instructions || "",
          }));
          setCart(pendingLines);
        }

        // Sync submitted items
        if (Array.isArray(o.submittedItems)) {
          const submittedLines: CartLine[] = o.submittedItems.map((it: any) => ({
            uid: String(it.order_item_id),
            orderItemId: it.order_item_id,
            itemId: it.menu_item_id,
            guest: it.addedByGuest?.guest_name || "Guest",
            qty: it.quantity,
            unit: parseFloat(it.unit_price),
            notes: it.special_instructions || "",
          }));
          setOrdered(submittedLines);
        }

        // Sync status to stage
        if (o.status === "confirmed") setStage(0);
        else if (o.status === "preparing") setStage(1);
        else if (o.status === "ready") setStage(2);
        else if (o.status === "served") setStage(3);

        if (o.payment_status === "processing") setBillRequested(true);
      })
      .catch((err) => {
        console.warn("Could not reload session:", err);
        clearSessionState(token);
      });
  }, [sessionToken, token, clearSessionState]);

  // Connect and bind Socket.io events
  useEffect(() => {
    if (!orderId) return;

    const socket = getSocket();
    socket.emit("join-order", { orderId });

    const handleGuestJoined = (data: { guestName: string; guestId: number }) => {
      if (data.guestName && data.guestName !== guest) {
        setOthers((prev) => {
          if (prev.includes(data.guestName)) return prev;
          return [...prev, data.guestName];
        });
        toast.info(`${data.guestName} joined Table ${table}! 👋`);
      }
    };

    const handleItemAdded = (data: { orderItem: any; addedBy: string }) => {
      const it = data.orderItem;
      if (!it) return;
      const newLine: CartLine = {
        uid: String(it.order_item_id),
        orderItemId: it.order_item_id,
        itemId: it.menu_item_id,
        guest: it.addedByGuest?.guest_name || data.addedBy || "Guest",
        qty: it.quantity,
        unit: parseFloat(it.unit_price),
        notes: it.special_instructions || "",
      };

      setCart((prev) => {
        const exists = prev.find((p) => p.orderItemId === it.order_item_id);
        if (exists) return prev;
        return [...prev, newLine];
      });

      if (data.addedBy && data.addedBy !== guest) {
        toast.info(`${data.addedBy} added ${it.menuItem?.name || "an item"} to the table cart`);
      }
    };

    const handleItemUpdated = (data: { orderItemId: number; quantity: number; updatedBy: string }) => {
      setCart((prev) =>
        prev.map((l) => (l.orderItemId === Number(data.orderItemId) ? { ...l, qty: data.quantity } : l))
      );
    };

    const handleItemRemoved = (data: { orderItemId: number; removedBy: string }) => {
      setCart((prev) => prev.filter((l) => l.orderItemId !== Number(data.orderItemId)));
    };

    const handleOrderSubmitted = (data: { orderId: number; submittedBy: string; itemCount: number }) => {
      if (sessionToken) {
        getOrderSession(sessionToken)
          .then((res) => {
            if (!res?.order) return;
            const submitted = Array.isArray(res.order.submittedItems) ? res.order.submittedItems : [];
            setOrdered(
              submitted.map((it: any) => ({
                uid: String(it.order_item_id),
                orderItemId: it.order_item_id,
                itemId: it.menu_item_id,
                guest: it.addedByGuest?.guest_name || "Guest",
                qty: it.quantity,
                unit: parseFloat(it.unit_price),
                notes: it.special_instructions || "",
              }))
            );
            setCart([]);
          })
          .catch(console.error);
      }
      setStage(1);
      if (data.submittedBy !== guest) {
        toast.success(`${data.submittedBy} sent ${data.itemCount} items to the kitchen! 🍳`);
      }
    };

    const handleStatusUpdated = (data: { status: string }) => {
      if (data.status === "confirmed") setStage(0);
      else if (data.status === "preparing") setStage(1);
      else if (data.status === "ready") setStage(2);
      else if (data.status === "served") setStage(3);
      toast.info(`Order status: ${data.status.toUpperCase()}`);
    };

    const handlePaymentProcessing = (data: { message?: string }) => {
      setBillRequested(true);
      toast.info(data.message || "A guest requested the bill! The server is on their way.");
    };

    const handleOrderCompleted = (data: { reason?: string; message?: string }) => {
      if (data?.reason && data.reason !== "paid_cash" && data.reason !== "paid_external") {
        toast.info(data.message || "This table session was closed by staff.");
      } else {
        toast.success("Order complete. Thank you for dining with us!");
      }
      clearSessionState(token);
    };

    const handleTableTransferred = (data: {
      newTableNumber: string;
      newQrCode?: string;
      sessionClosed?: boolean;
    }) => {
      if (data.sessionClosed) {
        toast.info(`Your items were transferred to Table ${data.newTableNumber}. Scan Table ${data.newTableNumber}'s QR code to continue.`);
        clearSessionState(token);
        return;
      }

      if (data.newTableNumber) {
        setTable(String(data.newTableNumber));
        toast.info(`Cashier moved your party to Table ${data.newTableNumber}.`);
      }

      if (data.newQrCode && data.newQrCode !== token && typeof window !== "undefined") {
        if (sessionToken) sessionStorage.setItem(`scanndine_session_${data.newQrCode}`, sessionToken);
        if (guest) sessionStorage.setItem(`scanndine_guest_${data.newQrCode}`, guest);
        if (orderId) sessionStorage.setItem(`scanndine_order_${data.newQrCode}`, String(orderId));
        sessionStorage.setItem("scanndine_current_token", data.newQrCode);
        sessionStorage.removeItem(`scanndine_session_${token}`);
        sessionStorage.removeItem(`scanndine_guest_${token}`);
        sessionStorage.removeItem(`scanndine_order_${token}`);
        setToken(data.newQrCode);
      }
    };

    socket.on("guest-joined", handleGuestJoined);
    socket.on("item-added", handleItemAdded);
    socket.on("item-updated", handleItemUpdated);
    socket.on("item-removed", handleItemRemoved);
    socket.on("order-submitted", handleOrderSubmitted);
    socket.on("order-status-updated", handleStatusUpdated);
    socket.on("payment-processing", handlePaymentProcessing);
    socket.on("order-completed", handleOrderCompleted);
    socket.on("table-transferred", handleTableTransferred);

    return () => {
      socket.off("guest-joined", handleGuestJoined);
      socket.off("item-added", handleItemAdded);
      socket.off("item-updated", handleItemUpdated);
      socket.off("item-removed", handleItemRemoved);
      socket.off("order-submitted", handleOrderSubmitted);
      socket.off("order-status-updated", handleStatusUpdated);
      socket.off("payment-processing", handlePaymentProcessing);
      socket.off("order-completed", handleOrderCompleted);
      socket.off("table-transferred", handleTableTransferred);
    };
  }, [orderId, guest, table, token, sessionToken, clearSessionState]);

  // Join table action
  const joinTable = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Name is required");
    if (!token || tableValid === false) throw new Error("Please scan a valid table QR code first");

    const result = await scanAndJoin(token, trimmed, sessionToken);
    const confirmedName = result.guest?.guestName || trimmed;

    setGuestRaw(confirmedName);
    setSessionToken(result.guest.sessionToken);
    setOrderId(result.order.orderId);
    if (result.table?.tableNumber) setTable(String(result.table.tableNumber));

    sessionStorage.setItem(`scanndine_guest_${token}`, confirmedName);
    sessionStorage.setItem(`scanndine_session_${token}`, result.guest.sessionToken);
    sessionStorage.setItem(`scanndine_order_${token}`, String(result.order.orderId));
    sessionStorage.setItem("scanndine_current_token", token);

    // Immediately fetch companion guests and any existing cart/orders
    const sessionData = await getOrderSession(result.guest.sessionToken);
    if (sessionData?.order?.guests) {
      const companions = sessionData.order.guests
        .map((g: any) => g.guest_name)
        .filter((n: string) => n && n !== confirmedName);
      setOthers(companions);
    }
  };

  // Add item action
  const add = async (line: Omit<CartLine, "uid" | "guest">) => {
    if (!sessionToken) {
      // Local fallback
      setCart((c) => [...c, { ...line, guest, uid: Math.random().toString(36).slice(2) }]);
      return;
    }

    try {
      const res = await addItemToOrder(sessionToken, line.itemId, line.qty, line.notes);
      const it = res.orderItem;
      const newLine: CartLine = {
        uid: String(it.order_item_id),
        orderItemId: it.order_item_id,
        itemId: it.menu_item_id,
        guest: it.addedByGuest?.guest_name || guest,
        qty: it.quantity,
        unit: parseFloat(it.unit_price),
        notes: it.special_instructions || "",
      };
      setCart((prev) => {
        const exists = prev.find((p) => p.orderItemId === it.order_item_id);
        if (exists) return prev;
        return [...prev, newLine];
      });
      toast.success(`Added ${line.qty}× to cart`);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to add item");
    }
  };

  // Update quantity action
  const setQty = async (uid: string, qty: number) => {
    const item = cart.find((l) => l.uid === uid);
    if (!item) return;

    if (qty <= 0) {
      setCart((c) => c.filter((l) => l.uid !== uid));
      if (sessionToken && item.orderItemId) {
        removeOrderItem(sessionToken, item.orderItemId).catch(console.error);
      }
    } else {
      setCart((c) => c.map((l) => (l.uid === uid ? { ...l, qty } : l)));
      if (sessionToken && item.orderItemId) {
        updateOrderItem(sessionToken, item.orderItemId, qty).catch(console.error);
      }
    }
  };

  // Submit order action
  const submit = async () => {
    if (!orderId || !sessionToken) {
      setOrdered((o) => [...o, ...cart]);
      setCart([]);
      setStage(1);
      return;
    }

    try {
      await submitOrderApi(orderId, sessionToken);
      setOrdered((o) => {
        const existingIds = new Set(o.map((x) => x.orderItemId ?? x.uid));
        const toAdd = cart.filter((x) => !existingIds.has(x.orderItemId ?? x.uid));
        return [...o, ...toAdd];
      });
      setCart([]);
      setStage(1);
      toast.success("Order sent to the kitchen! 🍳");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to submit order");
    }
  };

  // Request bill action
  const requestBill = async () => {
    if (!orderId || !sessionToken) {
      setBillRequested(true);
      toast.success("Bill requested!");
      return;
    }

    try {
      await requestPaymentApi(orderId, sessionToken);
      setBillRequested(true);
      toast.success("Bill requested! Your server has been notified.");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to request bill");
    }
  };

  const value = useMemo<Ctx>(
    () => ({
      brand,
      setBrand,
      table,
      setTable,
      token,
      tableValid,
      tableError,
      restaurantInfo,
      switchTableToken,
      guest,
      setGuest: (g) => setGuestRaw(g.trim()),
      others,
      cart,
      ordered,
      orderId,
      sessionToken,
      stage,
      setStage,
      payMethod,
      setPayMethod,
      billRequested,
      joinTable,
      add,
      setQty,
      submit,
      requestBill,
      menu,
      refreshMenu: loadLiveMenu,
    }),
    [
      brand,
      table,
      token,
      tableValid,
      tableError,
      restaurantInfo,
      switchTableToken,
      guest,
      others,
      cart,
      ordered,
      orderId,
      sessionToken,
      stage,
      payMethod,
      billRequested,
      menu,
      loadLiveMenu,
    ]
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}

export const money = (n: number) => `${Number(n || 0).toFixed(2)} EGP`;
export const sum = (lines: CartLine[]) => lines.reduce((acc, l) => acc + (l.unit * l.qty), 0);
export const count = (lines: CartLine[]) => lines.reduce((acc, l) => acc + l.qty, 0);
let liveMenuCache: MenuItem[] = [...MENU];

export const itemById = (id: string | number): MenuItem =>
  liveMenuCache.find((m) => String(m.id) === String(id)) ||
  MENU.find((m) => String(m.id) === String(id)) ||
  liveMenuCache[0] ||
  MENU[0];
