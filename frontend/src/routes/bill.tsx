import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Apple, Banknote, ChevronDown, CreditCard, Users, User, UserPlus, Check, ArrowRight } from "lucide-react";
import { AppBar, Avatar, Badge, Button, Card, Chip, Divider, OptionTile, PriceRow, StickyActionBar } from "@/components/ds";
import { TableSessionGuard } from "@/components/TableSessionGuard";
import { useOrder } from "@/components/screens";
import { SERVICE, TAX, itemById, money, sum, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/bill")({
  head: () => ({
    meta: [
      { title: "Your Bill — Lil kitchen" },
      { name: "description", content: "Review the bill, split it between guests and pay from your phone." },
      { property: "og:title", content: "Your Bill — Lil kitchen" },
      { property: "og:description", content: "Review the bill, split it between guests and pay from your phone." },
    ],
  }),
  component: () => (
    <TableSessionGuard>
      <Bill />
    </TableSessionGuard>
  ),
});

type TipOption = "none" | "10" | "20" | "40" | "custom";

function Bill() {
  const { guest, others, payMethod, setPayMethod, table, requestBill, billRequested } = useStore();
  const rawOrder = useOrder();
  const nav = useNavigate();
  
  const [showItemsSummary, setShowItemsSummary] = useState(false);
  const [mode, setMode] = useState<"together" | "split">("together");
  const [splitBy, setSplitBy] = useState<"items" | "equal">("items");

  // Dynamic guest list for bill splitting (starts with seated guests + allows adding more)
  const initialGuests = useMemo(() => {
    const list = [guest, ...others].filter(Boolean);
    return Array.from(new Set(list));
  }, [guest, others]);

  const [billGuests, setBillGuests] = useState<string[]>(initialGuests);
  const [newGuestName, setNewGuestName] = useState("");
  const [isAddingGuest, setIsAddingGuest] = useState(false);

  // Expand order items into individual 1x units so each unit can be assigned
  const unitItems = useMemo(() => {
    const units: Array<{
      unitKey: string;
      itemId: string | number;
      name: string;
      unitPrice: number;
      originalGuest: string;
    }> = [];

    rawOrder.forEach((l) => {
      const it = itemById(l.itemId);
      for (let i = 0; i < (l.qty || 1); i++) {
        units.push({
          unitKey: `${l.uid}-unit-${i}`,
          itemId: l.itemId,
          name: it.name,
          unitPrice: l.unit,
          originalGuest: l.guest,
        });
      }
    });

    return units;
  }, [rawOrder]);

  // Assignments mapping: unitKey -> guestName
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  // Get effective assigned guest for an item unit
  const getAssignedGuest = (unitKey: string, defaultGuest: string) => {
    return assignments[unitKey] || defaultGuest;
  };

  const reassignItem = (unitKey: string, targetGuest: string) => {
    setAssignments((prev) => ({
      ...prev,
      [unitKey]: targetGuest,
    }));
    toast.success(`Item reassigned to ${targetGuest}`);
  };

  // Add dynamic guest handler
  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGuestName.trim();
    if (!trimmed) return;
    if (billGuests.some((g) => g.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`"${trimmed}" is already on the bill.`);
      return;
    }
    setBillGuests((prev) => [...prev, trimmed]);
    setNewGuestName("");
    setIsAddingGuest(false);
    toast.success(`Added ${trimmed} to the bill.`);
  };

  // Tip management: Default "none" (0 EGP), options: None, 10, 20, 40, Custom
  const [tipOption, setTipOption] = useState<TipOption>("none");
  const [customTip, setCustomTip] = useState<string>("");

  const tipAmount = useMemo(() => {
    if (tipOption === "none") return 0;
    if (tipOption === "10") return 10;
    if (tipOption === "20") return 20;
    if (tipOption === "40") return 40;
    if (tipOption === "custom") {
      const val = parseFloat(customTip);
      return isNaN(val) || val < 0 ? 0 : val;
    }
    return 0;
  }, [tipOption, customTip]);

  // Claimed guests (who this device is paying for, defaults to user)
  const [claimed, setClaimed] = useState<string[]>([guest]);
  const [loading, setLoading] = useState(false);

  const sub = sum(rawOrder);
  const taxAmount = sub * TAX;
  const serviceAmount = sub * SERVICE;
  const k = 1 + TAX + SERVICE;
  const total = sub * k + tipAmount;

  // Calculate share per guest
  const getGuestShare = (g: string) => {
    if (splitBy === "equal") {
      const guestCount = Math.max(1, billGuests.length);
      return total / guestCount;
    }

    // Split By Items
    const guestUnits = unitItems.filter((u) => getAssignedGuest(u.unitKey, u.originalGuest) === g);
    const guestSubtotal = guestUnits.reduce((acc, u) => acc + u.unitPrice, 0);
    const guestBase = guestSubtotal * k;
    const guestTip = sub > 0 ? (guestSubtotal / sub) * tipAmount : 0;
    return guestBase + guestTip;
  };

  const due = mode === "together" ? total : claimed.reduce((s, g) => s + getGuestShare(g), 0);

  const label =
    payMethod === "apple"
      ? `Apple Pay • ${money(due)}`
      : payMethod === "cash"
      ? `Confirm Cash Payment • ${money(due)}`
      : `Pay ${money(due)}`;

  const handlePay = async () => {
    setLoading(true);
    try {
      await requestBill();
      nav({ to: "/receipt" });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <AppBar title="Your Bill" back="/status" right={<Badge tone="table">Table {table}</Badge>} />
      <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-6">
        {billRequested && (
          <div className="rounded-md bg-warning-soft p-3 t-body-m text-warning flex items-center gap-2">
            🔔 <b>Bill Requested:</b> Your server or cashier has been notified.
          </div>
        )}

        {/* Total & Tip Check Card */}
        <Card>
          <PriceRow label="Subtotal" amount={money(sub)} muted />
          <PriceRow label="VAT 14%" amount={money(taxAmount)} muted />
          <PriceRow label="Service 12%" amount={money(serviceAmount)} muted />

          {/* ADD A TIP SECTION AT START OF CHECK */}
          <div className="pt-3 pb-2 border-t border-line/60 my-1">
            <div className="flex items-center justify-between mb-2">
              <span className="t-body-m font-semibold text-ink-1">Add a Tip</span>
              {tipAmount > 0 && <span className="t-body-s font-bold text-brand">+{money(tipAmount)}</span>}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {(["none", "10", "20", "40", "custom"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTipOption(opt)}
                  className={cn(
                    "h-9 rounded-lg text-xs font-semibold border transition-all flex items-center justify-center",
                    tipOption === opt
                      ? "border-brand bg-brand-soft text-brand font-bold shadow-xs"
                      : "border-line bg-card text-ink-2 hover:border-ink-3 hover:text-ink-1"
                  )}
                >
                  {opt === "none" ? "None" : opt === "custom" ? "Custom" : `${opt} EGP`}
                </button>
              ))}
            </div>
            {tipOption === "custom" && (
              <div className="relative mt-2">
                <input
                  type="number"
                  min="0"
                  step="5"
                  placeholder="Enter custom tip (e.g. 30)"
                  value={customTip}
                  onChange={(e) => setCustomTip(e.target.value)}
                  className="w-full h-10 px-3 pr-14 rounded-md border border-brand bg-card text-sm text-ink-1 outline-none"
                  autoFocus
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-ink-3">EGP</span>
              </div>
            )}
          </div>

          <Divider />
          <div className="flex items-end justify-between pt-1">
            <span className="t-overline text-ink-2">Grand total</span>
            <span className="t-display tabular font-bold text-brand">{money(total)}</span>
          </div>

          {rawOrder.length > 0 && (
            <button
              onClick={() => setShowItemsSummary((v) => !v)}
              className="flex h-10 items-center justify-between t-body-m font-semibold text-brand mt-1"
            >
              {showItemsSummary ? "Hide" : "Show"} {unitItems.length} items ordered{" "}
              <ChevronDown className={cn("size-4 transition-transform", showItemsSummary && "rotate-180")} />
            </button>
          )}

          {showItemsSummary && (
            <div className="space-y-1 pt-1 border-t border-line/40">
              {rawOrder.map((l) => (
                <PriceRow
                  key={l.uid}
                  muted
                  label={
                    <>
                      {l.qty}× {itemById(l.itemId).name} <span className="text-ink-3">· ordered by {l.guest}</span>
                    </>
                  }
                  amount={money(l.unit * l.qty)}
                />
              ))}
            </div>
          )}

          {rawOrder.length === 0 && <p className="t-body-m text-ink-3 py-2">No items ordered yet.</p>}
        </Card>

        {/* How would you like to pay */}
        <Card>
          <h2 className="t-h-m">How would you like to pay?</h2>
          <OptionTile
            icon={<User className="size-5" />}
            title="Pay Together"
            desc="One payer covers the whole table"
            selected={mode === "together"}
            onClick={() => setMode("together")}
          />
          <OptionTile
            icon={<Users className="size-5" />}
            title="Split by Guest / Items"
            desc="Assign dishes and split fairly"
            selected={mode === "split"}
            onClick={() => setMode("split")}
          />

          {mode === "split" && (
            <div className="flex flex-col gap-4 pt-3 border-t border-line/60 mt-1">
              {/* Split Mode Selector */}
              <div className="flex gap-2">
                <Chip selected={splitBy === "items"} onClick={() => setSplitBy("items")}>
                  By Items
                </Chip>
                <Chip selected={splitBy === "equal"} onClick={() => setSplitBy("equal")}>
                  Split Equally
                </Chip>
              </div>

              {/* Add Person Button & Form */}
              <div className="rounded-xl border border-line bg-surface p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="t-body-s font-semibold text-ink-1">
                    👥 People on this check ({billGuests.length})
                  </span>
                  {!isAddingGuest && (
                    <button
                      type="button"
                      onClick={() => setIsAddingGuest(true)}
                      className="text-xs font-bold text-brand hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="size-3.5" /> + Add Person
                    </button>
                  )}
                </div>

                {isAddingGuest && (
                  <form onSubmit={handleAddGuest} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Enter name (e.g. Lina, Omar)"
                      value={newGuestName}
                      onChange={(e) => setNewGuestName(e.target.value)}
                      className="flex-1 h-9 px-3 rounded-lg border border-line bg-card text-xs text-ink-1 outline-none focus:border-brand"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-lg bg-brand text-white font-bold text-xs hover:opacity-90"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingGuest(false)}
                      className="h-9 px-2 text-xs text-ink-3 hover:text-ink-1"
                    >
                      Cancel
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {billGuests.map((g) => (
                    <span
                      key={g}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
                        g === guest
                          ? "border-brand bg-brand-soft text-brand font-bold"
                          : "border-line bg-card text-ink-2"
                      )}
                    >
                      <span className="size-2 rounded-full bg-current opacity-70" />
                      {g} {g === guest && "(you)"}
                    </span>
                  ))}
                </div>
              </div>

              {/* In "By Items" mode: Allow re-assigning dishes */}
              {splitBy === "items" && unitItems.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <h3 className="t-body-s font-bold text-ink-1">🍽️ Assign Food & Drinks</h3>
                    <span className="text-[11px] text-ink-3">Tap to reassign dish</span>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {unitItems.map((u) => {
                      const currentAssigned = getAssignedGuest(u.unitKey, u.originalGuest);
                      return (
                        <div
                          key={u.unitKey}
                          className="flex items-center justify-between p-2.5 rounded-lg border border-line bg-card text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-ink-1 truncate">{u.name}</p>
                            <p className="text-ink-3 font-mono">{money(u.unitPrice)}</p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-ink-3">For:</span>
                            <select
                              value={currentAssigned}
                              onChange={(e) => reassignItem(u.unitKey, e.target.value)}
                              className="h-8 px-2 rounded-md border border-line bg-surface text-xs font-bold text-brand outline-none focus:border-brand cursor-pointer"
                            >
                              {billGuests.map((bg) => (
                                <option key={bg} value={bg}>
                                  {bg} {bg === guest ? "(you)" : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Guest Shares Cards */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="t-body-s font-bold text-ink-1">Select Who You Are Paying For</h3>
                  <span className="text-[11px] text-ink-3">Tap card to select</span>
                </div>

                {billGuests.map((g, i) => {
                  const on = claimed.includes(g);
                  const guestShare = getGuestShare(g);
                  const assignedCount = unitItems.filter(
                    (u) => getAssignedGuest(u.unitKey, u.originalGuest) === g
                  ).length;

                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setClaimed((c) => (on ? c.filter((x) => x !== g) : [...c, g]))}
                      className={cn(
                        "w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all",
                        on
                          ? "border-[2px] border-brand bg-brand-soft/60 shadow-xs"
                          : "border-line bg-card hover:border-ink-3 opacity-80"
                      )}
                    >
                      <div className="relative shrink-0">
                        <Avatar name={g} i={i} size={36} />
                        {on && (
                          <div className="absolute -bottom-1 -right-1 size-4 rounded-full bg-brand text-white grid place-items-center">
                            <Check className="size-2.5" strokeWidth={3} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-ink-1 text-sm truncate">
                            {g === guest ? `${g} (you)` : g}
                          </span>
                          {on && <Badge tone="table">Paying</Badge>}
                        </div>
                        <p className="text-[11px] text-ink-3">
                          {splitBy === "items" ? `${assignedCount} item${assignedCount === 1 ? "" : "s"} assigned` : "Equal table share"}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold tabular text-ink-1">
                          {money(guestShare)}
                        </span>
                        <p className="text-[10px] text-ink-3">tax & tip incl.</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {/* Payment method */}
        <Card>
          <h2 className="t-h-m">Payment method</h2>
          <OptionTile
            icon={<Apple className="size-5" />}
            title="Apple Pay"
            selected={payMethod === "apple"}
            onClick={() => setPayMethod("apple")}
          />
          <OptionTile
            icon={<CreditCard className="size-5" />}
            title="Credit / Debit Card"
            desc="Visa, Mastercard, Amex"
            selected={payMethod === "card"}
            onClick={() => setPayMethod("card")}
          />
          <OptionTile
            icon={<Banknote className="size-5" />}
            title="Cash to Waiter"
            desc="Your server will collect at the table"
            selected={payMethod === "cash"}
            onClick={() => setPayMethod("cash")}
          />
        </Card>
      </main>

      <StickyActionBar>
        <Button
          block
          disabled={rawOrder.length === 0 || loading || (mode === "split" && claimed.length === 0)}
          loading={loading}
          onClick={handlePay}
        >
          {label}
        </Button>
      </StickyActionBar>
    </div>
  );
}
