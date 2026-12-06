import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Droplet, MessageCircle, MoreHorizontal, Search, Utensils } from "lucide-react";
import {
  Badge, BottomSheet, Button, Card, CartItemRow, Chip, CloseFab, Divider, MenuItemCard, ModifierGroup,
  OptionTile, OrderProgress, QtyStepper, RestaurantHeader, StickyCartBar, TableServiceDock, WaitTimeCard, buttonVariants,
} from "@/components/ds";
import { MENU, count, itemById, money, sum, useStore, getImageForCategory, type CartLine, type MenuItem, type Stage } from "@/lib/store";
import { cn } from "@/lib/utils";

/* ================= SCREEN 1 + 2: MENU & ITEM SHEET ================= */
const CATS = ["All", "🔥 Popular", "Chicken", "Crashed Burgers", "Boxes", "Appetizers", "Tenders", "Sauces", "Sodas", "Shakes", "Sundae", "Drinks"];
const DIET = ["All", "🌱 Vegetarian", "🌶️ Spicy", "Gluten-Free"];

export function MenuScreen({ preview }: { preview?: boolean }) {
  const { cart, setQty, guest, table, menu } = useStore();
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);

  const activeMenu = menu && menu.length > 0 ? menu : MENU;

  const dynamicCats = useMemo(() => {
    const fromMenu = Array.from(new Set(activeMenu.map((m) => m.category).filter(Boolean)));
    return ["All", "🔥 Popular", ...fromMenu];
  }, [activeMenu]);

  const selectedCat = dynamicCats[cat] || "All";

  const filter = (m: MenuItem) => m.name.toLowerCase().includes(q.toLowerCase());

  const mine = (id: string | number) => cart.find((l) => String(l.itemId) === String(id) && l.guest === guest);
  const card = (m: MenuItem) => {
    const line = mine(m.id);
    return (
      <MenuItemCard
        key={m.id}
        {...m}
        category={m.category}
        inCart={line?.qty}
        onQty={line ? (n) => setQty(line.uid, n) : undefined}
        onOpen={() => !preview && setOpen(m)}
      />
    );
  };

  const sections = useMemo(() => {
    if (selectedCat === "🔥 Popular" || cat === 1) {
      const popItems = activeMenu.filter((m) => m.popular && filter(m));
      return popItems.length > 0 ? [{ name: "🔥 Most Popular", items: popItems }] : [];
    }
    if (cat > 1) {
      const catItems = activeMenu.filter((m) => m.category === selectedCat && filter(m));
      return catItems.length > 0 ? [{ name: selectedCat, items: catItems }] : [];
    }
    // "All": display all available categories cleanly
    const groups: { name: string; items: MenuItem[] }[] = [];
    const popItems = activeMenu.filter((m) => m.popular && filter(m));
    if (popItems.length > 0) {
      groups.push({ name: "🔥 Most Popular", items: popItems });
    }
    const distinctCats = Array.from(new Set(activeMenu.map((m) => m.category).filter(Boolean)));
    for (const c of distinctCats) {
      const items = activeMenu.filter((m) => m.category === c && filter(m));
      if (items.length > 0) {
        groups.push({ name: c, items });
      }
    }
    return groups;
  }, [activeMenu, cat, selectedCat, q]);

  return (
    <div className="flex min-h-full flex-col">
      <RestaurantHeader />
      <div className="flex flex-col gap-3 bg-surface px-4 pb-2 pt-3 border-b border-line">
        <label className="flex h-11 items-center gap-2 rounded-md bg-surface-muted px-3 text-ink-3">
          <Search className="size-5" strokeWidth={1.75} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search dishes, drinks..."
            className="h-full flex-1 bg-transparent t-body-m text-ink outline-none placeholder:text-ink-3"
          />
        </label>
      </div>

      <nav className="no-scrollbar sticky top-16 z-20 flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-3 shadow-xs">
        {dynamicCats.map((c, i) => <Chip key={c} selected={cat === i} onClick={() => setCat(i)}>{c}</Chip>)}
      </nav>

      <main className="flex flex-1 flex-col gap-6 px-4 pt-6">
        {sections.map((sec) => (
          <section key={sec.name} className="flex flex-col gap-3">
            <h2 className="t-h-m text-ink">{sec.name}</h2>
            <div className="flex flex-col gap-3">
              {sec.items.map(card)}
            </div>
          </section>
        ))}
        {sections.length === 0 && (
          <p className="py-12 text-center t-body-m text-ink-3">No dishes match your filters.</p>
        )}
        <div className="h-[100px]" />
      </main>

      {cart.length > 0 && <StickyCartBar items={count(cart)} total={sum(cart)} />}
      <ItemSheet item={open} onClose={() => setOpen(null)} />
    </div>
  );
}

const BUNS = [["Brioche Bun", 0], ["Potato Bun", 0], ["Gluten-Free Bun", 2]] as const;
const EXTRAS = [["Extra Cheddar", 1.5], ["Crispy Bacon", 2.5], ["Caramelized Onions", 1]] as const;

function ItemSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const { add } = useStore();
  const [bun, setBun] = useState(0);
  const [extras, setExtras] = useState<number[]>([0]);
  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);
  const isBurger = item?.category === "Burgers";
  const unit = (item?.price ?? 0) + (isBurger ? BUNS[bun][1] + extras.reduce((s, i) => s + EXTRAS[i][1], 0) : 0);

  const close = () => { onClose(); setBun(0); setExtras([0]); setNote(""); setQty(1); };
  if (!item) return null;
  const notes = [isBurger && BUNS[bun][0], ...(isBurger ? extras.map((i) => EXTRAS[i][0]) : []), note].filter(Boolean).join(", ");

  return (
    <BottomSheet
      open
      onClose={close}
      footer={
        <div className="flex items-center gap-3">
          <QtyStepper value={qty} onChange={setQty} min={1} />
          <Button block className="flex-1" onClick={() => { add({ itemId: item.id, qty, unit, notes }); close(); }}>
            Add to Table Cart • {money(unit * qty)}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 pt-2">
        <div className="relative">
          <img src={item.img} alt={item.name} onError={(e) => { (e.target as HTMLImageElement).src = getImageForCategory(item.category); }} width={361} height={180} className="h-[180px] w-full rounded-lg object-cover" />
          <div className="absolute right-3 top-3"><CloseFab onClick={close} /></div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <h2 className="t-h-l">{item.name}</h2>
            <span className="t-h-m tabular">{money(item.price)}</span>
          </div>
          <p className="t-body-m text-ink-2">{item.desc}. Cooked to order, served with house pickles.</p>
        </div>
        <Divider />
        {isBurger && (
          <>
            <ModifierGroup title="Choose Bun" rule="Choose 1 · Required" required>
              {BUNS.map(([n, p], i) => (
                <OptionTile key={n} title={n} selected={bun === i} onClick={() => setBun(i)} trailing={p ? `+${money(p)}` : money(0)} />
              ))}
            </ModifierGroup>
            <ModifierGroup title="Add Extras" rule="Up to 3 · Optional">
              {EXTRAS.map(([n, p], i) => (
                <OptionTile key={n} kind="check" title={n} selected={extras.includes(i)} trailing={`+${money(p)}`}
                  onClick={() => setExtras((e) => (e.includes(i) ? e.filter((x) => x !== i) : [...e, i]))} />
              ))}
            </ModifierGroup>
          </>
        )}
        <ModifierGroup title="Special Instructions" rule="Optional">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="e.g., sauce on the side, well done"
            className="w-full resize-none rounded-md border border-line bg-surface p-3 t-body-m outline-none focus:border-brand" />
        </ModifierGroup>
      </div>
    </BottomSheet>
  );
}

/* ================= SCREEN 4 + 5: LIVE STATUS & CALL WAITER ================= */
export const useOrder = () => {
  const { ordered } = useStore();
  return ordered;
};

const STAGE_COPY = ["Order received!", "In the kitchen", "Ready to serve", "Enjoy your meal!"];

export function StatusScreen({ preview, stage: forced }: { preview?: boolean; stage?: Stage }) {
  const store = useStore();
  const stage = forced ?? store.stage;
  const order = useOrder();
  const [grouped, setGrouped] = useState(false);
  const [waiter, setWaiter] = useState(false);

  const rows = useMemo(() => (grouped ? [...order].sort((a, b) => a.guest.localeCompare(b.guest)) : order), [grouped, order]);

  return (
    <div className="flex min-h-full flex-col">
      <RestaurantHeader compact />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-8">
<div className="flex flex-col items-center gap-2 py-2 text-center">
          <div className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
            <Check className="size-7" strokeWidth={2.5} />
          </div>
          <h1 className="t-h-l">{STAGE_COPY[stage]}</h1>
          <p className="t-body-m text-ink-2">{store.orderId ? `Order #${store.orderId} · Table ${store.table}` : "Order sent to kitchen"}</p>
        </div>

        <Card><OrderProgress stage={stage} /></Card>

        {stage === 3 ? (
          <div className="flex items-center gap-4 rounded-lg bg-brand-soft p-4">
            <span className="text-3xl">🍽️</span>
            <div><div className="t-h-m">Enjoy your meal!</div><p className="t-body-m text-ink-2">When you're ready, request the bill below.</p></div>
          </div>
        ) : (
          <WaitTimeCard value={stage === 2 ? "1-2 min" : stage === 0 ? "15-18 min" : "12-15 min"}
            helper={stage === 2 ? "Your server is bringing it over." : "We'll update this as the kitchen progresses."} />
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="t-overline text-ink-2">Your table's order</span>
          <button onClick={() => setGrouped((g) => !g)} className="h-11 t-caption font-semibold text-brand">
            {grouped ? "Show in order" : "Group by guest"}
          </button>
        </div>
        <Card className="gap-0 py-1">
          {rows.map((l, i) => {
            const m = itemById(l.itemId);
            return (
              <div key={l.uid} className={cn("flex items-start gap-3 py-3", i > 0 && "border-t border-line")}>
                <span className="mt-0.5 t-body-m font-semibold text-ink-3 tabular">{l.qty}×</span>
                <div className="min-w-0 flex-1">
                  <div className="t-body-l leading-5">{m.name}</div>
                  {l.notes && <p className="t-caption font-normal text-ink-2">{l.notes}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="t-body-m font-semibold tabular">{money(l.unit * l.qty)}</span>
                  <Badge tone={l.guest === store.guest ? "brand" : "guest"} className="px-2 py-0">{l.guest}</Badge>
                </div>
              </div>
            );
          })}
        </Card>
        <div className="flex justify-between px-1 t-body-l"><span className="text-ink-2">Subtotal</span><span className="font-bold tabular">{money(sum(order))}</span></div>
        <Link to="/menu" className={buttonVariants({ variant: "secondary", block: true })}>+ Order More Items to Table</Link>
        <div className="h-[120px]" />
      </main>
      <TableServiceDock onWaiter={() => !preview && setWaiter(true)} highlightBill={stage === 3} />
      <WaiterSheet open={waiter} onClose={() => setWaiter(false)} />
    </div>
  );
}

const HELP = [
  ["Need Water", Droplet],
  ["Napkins / Cutlery", Utensils],
  ["Question for Server", MessageCircle],
  ["Something Else", MoreHorizontal],
] as const;

function WaiterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { table } = useStore();
  const [pick, setPick] = useState(0);
  const [sent, setSent] = useState(false);
  const close = () => { onClose(); setTimeout(() => setSent(false), 300); };
  return (
    <BottomSheet open={open} onClose={close} size="compact"
      footer={sent ? <Button variant="neutral" block onClick={close}>Done</Button> : <Button block onClick={() => setSent(true)}>Send Request</Button>}>
      {sent ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="grid size-14 place-items-center rounded-full bg-success-soft text-success"><Check className="size-7" strokeWidth={2.5} /></div>
          <h2 className="t-h-m">Waiter notified</h2>
          <Badge tone="success">Usually 1-2 min</Badge>
          <p className="t-body-m text-ink-2">Someone is heading to Table {table}.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pt-2">
          <div><h2 className="t-h-m">How can we help?</h2><p className="t-body-m text-ink-2">A team member will come to Table {table}</p></div>
          <div className="grid grid-cols-2 gap-2">
            {HELP.map(([t, I], i) => (
              <button key={t} onClick={() => setPick(i)}
                className={cn("flex h-[88px] flex-col items-start justify-between rounded-md border p-3 text-left",
                  pick === i ? "border-[1.5px] border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink")}>
                <I className="size-5" strokeWidth={1.75} />
                <span className="t-body-m font-semibold">{t}</span>
              </button>
            ))}
          </div>
          <input placeholder="Add a note (optional)" className="h-12 rounded-md border border-line px-3 t-body-m outline-none focus:border-brand" />
        </div>
      )}
    </BottomSheet>
  );
}

export { OptionTile };
