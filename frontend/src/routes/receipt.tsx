import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Download, Mail, Star } from "lucide-react";
import { Button, Card, Chip, Divider, Logo, PriceRow, StickyActionBar, buttonVariants } from "@/components/ds";
import { TableSessionGuard } from "@/components/TableSessionGuard";
import { useOrder } from "@/components/screens";
import { BRANDS, SERVICE, TAX, itemById, money, sum, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/receipt")({
  head: () => ({
    meta: [
      { title: "Receipt — Lil kitchen" },
      { name: "description", content: "Your digital receipt and a quick note on how everything was." },
      { property: "og:title", content: "Receipt — Lil kitchen" },
      { property: "og:description", content: "Your digital receipt and a quick note on how everything was." },
    ],
  }),
  component: () => (
    <TableSessionGuard>
      <Receipt />
    </TableSessionGuard>
  ),
});

const TIPS = [["10%", 0.1], ["15%", 0.15], ["20%", 0.2], ["No tip", 0]] as const;
const PAY = { apple: "Apple Pay", card: "Visa •• 4821", cash: "Cash to Waiter" } as Record<string, string>;

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} aria-label={`${n} stars`} onClick={() => onChange(n)} className="grid size-11 place-items-center">
          <Star className={cn("size-6", n <= value ? "fill-brand-accent text-brand-accent" : "text-gray-300")} strokeWidth={1.75} />
        </button>
      ))}
    </div>
  );
}

function Receipt() {
  const { brand, payMethod, table, guest } = useStore();
  const order = useOrder();
  const [done, setDone] = useState(false);
  const [food, setFood] = useState(5);
  const [service, setService] = useState(4);
  const [chips, setChips] = useState<string[]>(["Delicious"]);
  const [tip, setTip] = useState(1);
  const sub = sum(order);
  const tipAmt = sub * TIPS[tip][1];
  const total = sub * (1 + TAX + SERVICE) + tipAmt;

  if (done)
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-8 text-center">
          <Logo size={64} />
          <h1 className="t-display">Thank you for dining with us</h1>
          <p className="t-body-m text-ink-2">We hope to see you again at {BRANDS[brand].name}.</p>
          <div className="flex w-full flex-col gap-2 pt-4">
            <Button variant="secondary" block onClick={() => setDone(false)}>View receipt</Button>
            <Link to="/" className={buttonVariants({ variant: "tertiary", block: true })}>Close</Link>
          </div>
        </div>
    );

  return (
      <div className="flex min-h-screen flex-col">
        <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-[59px]">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="grid size-14 place-items-center rounded-full bg-success-soft text-success"><Check className="size-7" strokeWidth={2.5} /></div>
            <h1 className="t-h-l">Payment complete</h1>
            <p className="t-body-m text-ink-2">Paid with {PAY[payMethod]}</p>
          </div>

          <div className="perforated rounded-b-lg bg-surface px-4 pb-4 pt-6 shadow-e1">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3"><Logo /><div className="t-h-m">{BRANDS[brand].name}</div></div>
              <div className="grid grid-cols-2 gap-y-1 t-caption text-ink-2">
                <span>Table {table}</span><span className="text-right">Order #A-2047</span>
                <span>Nov 6, 2026 · 8:31 PM</span><span className="text-right">3 guests</span>
              </div>
              <Divider dashed />
              {order.map((l) => <PriceRow key={l.uid} label={`${l.qty}× ${itemById(l.itemId).name}`} amount={money(l.unit * l.qty)} />)}
              <Divider dashed />
              <PriceRow muted label="Subtotal" amount={money(sub)} />
              <PriceRow muted label="VAT 14%" amount={money(sub * TAX)} />
              <PriceRow muted label="Service 12%" amount={money(sub * SERVICE)} />
              <PriceRow muted label="Tip" amount={money(tipAmt)} />
              <Divider dashed />
              <PriceRow total label="Total paid" amount={money(total)} />
              <div className="flex gap-2 pt-1">
                <Button variant="tertiary" size="s" icon={<Download className="size-4" />}>Download PDF</Button>
                <Button variant="tertiary" size="s" icon={<Mail className="size-4" />}>Email receipt</Button>
              </div>
            </div>
          </div>

          <Card>
            <h2 className="t-h-m">How was everything?</h2>
            <div className="flex items-center justify-between"><span className="t-body-l">Food</span><Stars value={food} onChange={setFood} /></div>
            <div className="flex items-center justify-between"><span className="t-body-l">Service</span><Stars value={service} onChange={setService} /></div>
            <div className="flex flex-wrap gap-2">
              {["Delicious", "Fast service", "Friendly staff"].map((c) => (
                <Chip key={c} selected={chips.includes(c)} onClick={() => setChips((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}>{c}</Chip>
              ))}
            </div>
            <textarea rows={3} placeholder="Anything you'd like to share?" className="resize-none rounded-md border border-line p-3 t-body-m outline-none focus:border-brand" />
          </Card>

          <Card>
            <div className="flex items-center justify-between"><h2 className="t-h-m">Add a tip</h2><span className="t-body-m text-ink-2 tabular">{money(tipAmt)}</span></div>
            <div className="flex flex-wrap gap-2">
              {TIPS.map(([l], i) => <Chip key={l} selected={tip === i} onClick={() => setTip(i)}>{l}</Chip>)}
              <Chip>Custom</Chip>
            </div>
          </Card>
        </main>
        <StickyActionBar>
          <Button block onClick={() => setDone(true)}>Submit Feedback</Button>
          <Button variant="tertiary" size="m" block onClick={() => setDone(true)}>Skip</Button>
        </StickyActionBar>
      </div>
  );
}
