import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Badge, Button, Card, CartItemRow, PriceRow, AppBar, StickyActionBar, Divider, buttonVariants } from "@/components/ds";
import { TableSessionGuard } from "@/components/TableSessionGuard";
import { SERVICE, TAX, count, itemById, money, sum, useStore } from "@/lib/store";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Table Cart — Lil kitchen" },
      { name: "description", content: "Review everyone's items before sending the order to the kitchen." },
      { property: "og:title", content: "Table Cart — Lil kitchen" },
      { property: "og:description", content: "Review everyone's items before sending the order to the kitchen." },
    ],
  }),
  component: () => (
    <TableSessionGuard>
      <Cart />
    </TableSessionGuard>
  ),
});

function Cart() {
  const { cart, guest, others, setQty, submit, table } = useStore();
  const nav = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const guests = [guest, ...others].filter(Boolean);
  const sub = sum(cart);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await submit();
      nav({ to: "/status" });
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <AppBar title={`Table ${table} Cart`} back="/menu" right={<Badge tone="guest">{guests.length} Guests</Badge>} />
      <main className="flex flex-1 flex-col gap-4 px-4 pt-6 pb-6">
        <div className="rounded-md bg-info-soft p-3 t-body-m text-info">
          👥 <b>Shared Cart:</b> Items you add will be placed together for your table.
        </div>

        {guests.map((g) => {
          const lines = cart.filter((l) => l.guest === g);
          const me = g === guest;
          return (
            <Card key={g}>
              <div className="flex items-center justify-between">
                <h2 className="t-h-m">{me ? `Your Items (${g})` : `${g}'s Items`}</h2>
                {!me && <Badge tone="guest">Read-only</Badge>}
              </div>
              {lines.length === 0 && <p className="t-body-m text-ink-3">No items yet.</p>}
              {lines.map((l, i) => {
                const m = itemById(l.itemId);
                return (
                  <div key={l.uid} className="flex flex-col gap-3">
                    {i > 0 && <Divider />}
                    <CartItemRow
                      img={m.img}
                      name={m.name}
                      notes={l.notes}
                      guest={l.guest}
                      price={l.unit}
                      qty={l.qty}
                      readOnly={!me}
                      onQty={(n) => setQty(l.uid, n)}
                    />
                  </div>
                );
              })}
              <Divider />
              <PriceRow label="Subtotal" amount={money(sum(lines))} muted />
            </Card>
          );
        })}

        <Link to="/menu" className={buttonVariants({ variant: "secondary", block: true })}>
          + Add More Items
        </Link>

        <Card>
          <h2 className="t-h-m">Cost Summary</h2>
          <PriceRow label="Subtotal" amount={money(sub)} muted />
          <PriceRow label="Est. Taxes (14%)" amount={money(sub * TAX)} muted />
          <PriceRow label="Est. Service (12%)" amount={money(sub * SERVICE)} muted />
          <Divider />
          <PriceRow label="Total" amount={money(sub * (1 + TAX + SERVICE))} total />
        </Card>
      </main>
      <StickyActionBar>
        <Button block disabled={cart.length === 0 || submitting} loading={submitting} onClick={handleSubmit}>
          Submit Order to Kitchen ({count(cart)} items) 🍳
        </Button>
      </StickyActionBar>
    </div>
  );
}
