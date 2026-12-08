import { API_BASE } from "@/lib/config";

export async function validateTableQR(qrCode: string) {
  const res = await fetch(`${API_BASE}/tables/qr/${encodeURIComponent(qrCode)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Invalid QR code or table not found");
  return data.data.table;
}

export async function scanAndJoin(qrToken: string, guestName: string, sessionToken?: string | null) {
  const res = await fetch(`${API_BASE}/orders/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ qrToken, guestName, sessionToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to join table");
  return data.data;
}

export async function getOrderSession(sessionToken: string) {
  const res = await fetch(`${API_BASE}/orders/session/${sessionToken}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch session");
  return data.data;
}

export async function addItemToOrder(sessionToken: string, menuItemId: number | string, quantity: number, specialInstructions?: string) {
  const res = await fetch(`${API_BASE}/orders/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionToken,
      menuItemId: Number(menuItemId),
      quantity,
      specialInstructions: specialInstructions || "",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add item");
  return data.data;
}

export async function updateOrderItem(sessionToken: string, itemId: number | string, quantity: number) {
  const res = await fetch(`${API_BASE}/orders/items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken, quantity }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update item");
  return data.data;
}

export async function removeOrderItem(sessionToken: string, itemId: number | string) {
  const res = await fetch(`${API_BASE}/orders/items/${itemId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to remove item");
  return data.data;
}

export async function submitOrderApi(orderId: number | string, sessionToken: string) {
  const res = await fetch(`${API_BASE}/orders/${orderId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to submit order");
  return data.data;
}

export async function requestPaymentApi(orderId: number | string, sessionToken: string) {
  const res = await fetch(`${API_BASE}/orders/${orderId}/request-payment`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to request bill");
  return data.data;
}

export async function fetchRestaurantMenu(slug: string = "lil-kitchen") {
  const res = await fetch(`${API_BASE}/r/${slug}/menu`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch menu");
  return data.data.menuItems;
}
