import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Bell, Droplet } from "lucide-react";
import burger from "@/assets/burger.jpg";
import {
  Badge, Button, Card, CartItemRow, Chip, MenuItemCard, ModifierGroup, OptionTile, OrderProgress, PriceRow,
  QtyStepper, RestaurantHeader, StickyCartBar, TableServiceDock, WaitTimeCard, Divider, TagBadge,
} from "@/components/ds";
import { MenuScreen, StatusScreen } from "@/components/screens";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/system")({
  head: () => ({
    meta: [
      { title: "Design System — ScannDine" },
      { name: "description", content: "Foundations, components, theming and flow for the ScannDine dine-in UI." },
      { property: "og:title", content: "Design System — ScannDine" },
      { property: "og:description", content: "Foundations, components, theming and flow for the ScannDine dine-in UI." },
    ],
  }),
  component: System,
});

const TABS = ["Foundations", "Components", "Theming", "Flow"] as const;

function System() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Foundations");
  return (
    <div className="min-h-screen bg-app">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <div className="t-overline text-ink-3">ScannDine</div>
            <h1 className="t-h-l">Dine-in design system</h1>
          </div>
          <div className="flex gap-2">{TABS.map((t) => <Chip key={t} selected={tab === t} onClick={() => setTab(t)}>{t}</Chip>)}</div>
          <Link to="/" className="t-body-m font-semibold text-brand">Open prototype →</Link>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-10">
        {tab === "Foundations" && <Foundations />}
        {tab === "Components" && <Components />}
        {tab === "Theming" && <Theming />}
        {tab === "Flow" && <Flow />}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-4 t-overline text-ink-2">{title}</h2>
      {children}
    </section>
  );
}
function Swatch({ cls, name, hex }: { cls: string; name: string; hex: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className={cn("h-16 rounded-md border border-line", cls)} />
      <div className="t-caption text-ink">{name}</div>
      <div className="t-caption font-normal text-ink-3">{hex}</div>
    </div>
  );
}

function Foundations() {
  return (
    <>
      <Section title="Brand slots (change per restaurant)">
        {(["a", "b"] as const).map((b) => (
          <div key={b} data-brand={b} className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-6">
            <div className="col-span-2 t-h-m sm:col-span-1">Brand {b.toUpperCase()}</div>
            <Swatch cls="bg-brand" name="brand/primary" hex={b === "a" ? "#0F766E" : "#C2410C"} />
            <Swatch cls="bg-brand-hover" name="primary-hover" hex="−8%" />
            <Swatch cls="bg-brand-soft" name="primary-soft" hex="10% tint" />
            <Swatch cls="bg-on-brand" name="on-primary" hex={b === "a" ? "#FFF · 5.5:1 AA" : "#FFF · 5.2:1 AA"} />
            <Swatch cls="bg-brand-accent" name="brand/accent" hex="#F59E0B" />
          </div>
        ))}
      </Section>
      <Section title="Platform neutrals (fixed)">
        <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
          {[["bg-app", "bg/app", "#F8F9FA"], ["bg-surface", "surface/card", "#FFFFFF"], ["bg-surface-muted", "surface/muted", "#F1F3F5"], ["bg-line", "border/default", "#E5E7EB"], ["bg-line-strong", "border/strong", "#D1D5DB"], ["bg-ink", "text/primary", "#111827"], ["bg-ink-2", "text/secondary", "#4B5563"], ["bg-ink-3", "text/tertiary", "#9CA3AF"]].map(([c, n, h]) => <Swatch key={n} cls={c} name={n} hex={h} />)}
        </div>
        <div className="mt-4 flex overflow-hidden rounded-md">
          {["bg-gray-50", "bg-gray-100", "bg-gray-200", "bg-gray-300", "bg-gray-400", "bg-gray-500", "bg-gray-600", "bg-gray-700", "bg-gray-800", "bg-gray-900"].map((c, i) => (
            <div key={c} className={cn("flex h-14 flex-1 items-end p-1.5 t-caption", c, i > 4 ? "text-on-brand" : "text-ink")}>{i === 0 ? 50 : i * 100}</div>
          ))}
        </div>
      </Section>
      <Section title="Semantic">
        <div className="grid grid-cols-4 gap-4">
          {[["success", "#16A34A"], ["warning", "#D97706"], ["danger", "#DC2626"], ["info", "#2563EB"]].map(([n, h]) => (
            <div key={n} className="flex flex-col gap-2">
              <div className="flex h-16 overflow-hidden rounded-md">
                <div className={`flex-1 bg-${n}`} /><div className={`flex-1 bg-${n}-soft`} />
              </div>
              <div className="t-caption">{n} · {h}</div>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Typography — Plus Jakarta Sans">
        <Card className="gap-4">
          {[["t-display", "Display/XL 28/36 Bold", "$108.36"], ["t-h-l", "Heading/L 22/28 Bold", "Order received!"], ["t-h-m", "Heading/M 18/24 SemiBold", "Choose Bun"], ["t-body-l", "Body/L 16/24 Medium", "Smoked Truffle Burger"], ["t-body-m", "Body/M 14/20 Regular", "200g black angus patty, truffle mayo, aged cheddar"], ["t-caption", "Caption 12/16 Medium", "Added by Sara · 7:42 PM"], ["t-overline", "Overline 11/16 SemiBold +6%", "Your table's order"]].map(([c, l, s]) => (
            <div key={c} className="grid grid-cols-[200px_1fr] items-baseline gap-4 border-b border-line pb-3 last:border-0">
              <span className="t-caption text-ink-3">{l}</span><span className={c}>{s}</span>
            </div>
          ))}
        </Card>
      </Section>
      <div className="grid gap-8 md:grid-cols-3">
        <Section title="Spacing (4px base)">
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4, 6, 8, 10].map((n) => (
              <div key={n} className="flex items-center gap-3 t-caption"><span className="w-16 text-ink-3">space/{n}</span><span className="h-3 rounded-sm bg-brand" style={{ width: n * 4 }} />{n * 4}</div>
            ))}
          </div>
        </Section>
        <Section title="Radius">
          <div className="grid grid-cols-3 gap-3">
            {[["rounded-sm", "sm 8"], ["rounded-md", "md 12"], ["rounded-lg", "lg 16"], ["rounded-xl", "xl 24"], ["rounded-full", "full"]].map(([c, l]) => (
              <div key={l} className="flex flex-col items-center gap-1"><div className={cn("size-14 border-2 border-brand bg-brand-soft", c)} /><span className="t-caption text-ink-3">{l}</span></div>
            ))}
          </div>
        </Section>
        <Section title="Elevation">
          <div className="flex flex-col gap-4">
            {[["shadow-e1", "elevation/1 · cards"], ["shadow-e2", "elevation/2 · docks"], ["shadow-e3", "elevation/3 · sheets"]].map(([c, l]) => (
              <div key={c} className={cn("rounded-lg bg-surface p-4 t-caption", c)}>{l}</div>
            ))}
          </div>
        </Section>
      </div>
    </>
  );
}

function Spec({ name, children, wide }: { name: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-3", wide && "md:col-span-2")}>
      <div className="t-caption text-ink-3">{name}</div>
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-line-strong bg-app p-4">{children}</div>
    </div>
  );
}

function Components() {
  const [q, setQ] = useState(1);
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Spec name="Button · Primary / Secondary / Tertiary / Destructive · L M S · Disabled · Loading" wide>
        <div className="flex flex-wrap gap-3">
          <Button>Primary L</Button><Button variant="secondary">Secondary</Button><Button variant="tertiary">Tertiary</Button><Button variant="destructive">Destructive</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="m" icon={<Bell className="size-5" />}>With icon M</Button><Button size="s">Small S</Button><Button disabled>Disabled</Button><Button loading className="w-40">x</Button>
        </div>
      </Spec>
      <Spec name="Chip · Default / Selected / Disabled">
        <div className="flex flex-wrap gap-2"><Chip>Default</Chip><Chip selected>Selected</Chip><Chip disabled>Disabled</Chip></div>
      </Spec>
      <Spec name="Badge">
        <div className="flex flex-wrap gap-2"><Badge tone="table">Table 12</Badge><Badge>3 Guests</Badge><TagBadge tag="Veg" /><TagBadge tag="Spicy" /><TagBadge tag="GF" /><Badge tone="info">Info</Badge><Badge tone="success">Paid</Badge><Badge tone="warning">Unpaid</Badge></div>
      </Spec>
      <Spec name="Header/Restaurant" wide><div className="mx-auto w-[393px] overflow-hidden rounded-md"><RestaurantHeader /></div></Spec>
      <Spec name="Card/MenuItem · Default / In-cart">
        <MenuItemCard name="Smoked Truffle Burger" desc="200g black angus patty, truffle mayo, aged cheddar, brioche" price={18.5} img={burger} tags={["Spicy"]} onOpen={() => {}} />
        <MenuItemCard name="Smoked Truffle Burger" desc="200g black angus patty, truffle mayo, aged cheddar, brioche" price={18.5} img={burger} tags={[]} inCart={q} onQty={setQ} onOpen={() => {}} />
      </Spec>
      <Spec name="Stepper/Quantity · Stepper/OrderProgress">
        <QtyStepper value={q} onChange={setQ} />
        {([0, 1, 2, 3] as const).map((s) => <Card key={s}><OrderProgress stage={s} /></Card>)}
      </Spec>
      <Spec name="ModifierGroup + OptionTile">
        <ModifierGroup title="Choose Bun" rule="Choose 1 · Required" required>
          <OptionTile title="Brioche Bun" selected trailing="$0.00" />
          <OptionTile title="Gluten-Free Bun" trailing="+$2.00" />
        </ModifierGroup>
        <ModifierGroup title="Add Extras" rule="Up to 3 · Optional">
          <OptionTile kind="check" title="Crispy Bacon" selected trailing="+$2.50" />
          <OptionTile kind="check" title="Caramelized Onions" trailing="+$1.00" />
        </ModifierGroup>
        <OptionTile kind="none" icon={<Droplet className="size-5" />} title="Need Water" desc="Icon tile" />
      </Spec>
      <Spec name="Card/WaitTime · ListItem/CartItem · Row/Price">
        <WaitTimeCard />
        <Card><CartItemRow img={burger} name="Smoked Truffle Burger" notes="Medium Rare, Cheddar, No Pickles" guest="Sara" price={21} qty={1} onQty={() => {}} /></Card>
        <Card><CartItemRow img={burger} name="Spicy Crispy Chicken" guest="Omar" price={16} qty={1} readOnly /></Card>
        <Card><PriceRow label="Subtotal" amount="$86.00" muted /><Divider dashed /><PriceRow label="Total" amount="$108.36" total /></Card>
      </Spec>
      <Spec name="StickyCartBar · Dock/TableService" wide>
        <div className="relative mx-auto w-[393px]"><StickyCartBar items={3} total={42.5} /></div>
        <div className="relative mx-auto w-[393px]"><TableServiceDock onWaiter={() => {}} /></div>
      </Spec>
    </div>
  );
}

function Mini({ brand, children, label }: { brand: "a" | "b"; children: ReactNode; label: string }) {
  return (
    <div data-brand={brand} className="flex flex-col items-center gap-3">
      <div className="t-caption text-ink-2">{label}</div>
      <div className="h-[852px] w-[393px] overflow-y-auto overflow-x-hidden rounded-[40px] border-8 border-gray-900 bg-app no-scrollbar">{children}</div>
    </div>
  );
}

function Theming() {
  return (
    <>
      <p className="mb-8 max-w-2xl t-body-m text-ink-2">Same layout, same components, same multi-guest logic. Only <b>brand/primary</b> (and derived hover/soft/on-primary), accent, logo and name change.</p>
      <div className="flex flex-wrap justify-center gap-8">
        <Mini brand="a" label="Brand A · Emerald · Menu"><MenuScreen preview /></Mini>
        <Mini brand="b" label="Brand B · Terracotta · Menu"><MenuScreen preview /></Mini>
        <Mini brand="a" label="Brand A · Live status"><StatusScreen preview stage={1} /></Mini>
        <Mini brand="b" label="Brand B · Live status"><StatusScreen preview stage={1} /></Mini>
      </div>
    </>
  );
}

function Flow() {
  const steps = [
    ["0", "Join Table", "/", "Enter name → Join"],
    ["1", "Menu", "/menu", "Tap dish → sheet · Tap cart bar"],
    ["2", "Item sheet", "/menu", "Add to Table Cart → closes, bar updates"],
    ["3", "Table Cart", "/cart", "Submit Order to Kitchen"],
    ["4", "Live Status", "/status", "Call Waiter → sheet · Request Bill"],
    ["5", "Call Waiter", "/status", "Send Request → sent state"],
    ["6", "Bill & Split", "/bill", "Select method → Pay"],
    ["7", "Receipt", "/receipt", "Submit Feedback → Thank you"],
  ] as const;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {steps.map(([n, t, to, a]) => (
        <Link key={n} to={to} className="flex items-center gap-4 rounded-lg bg-surface p-4 shadow-e1 hover:shadow-md">
          <span className="grid size-10 place-items-center rounded-full bg-brand-soft t-body-l font-bold text-brand">{n}</span>
          <span className="flex-1"><span className="block t-body-l">{t}</span><span className="t-caption font-normal text-ink-2">{a}</span></span>
          <span className="t-caption text-ink-3">{to}</span>
        </Link>
      ))}
    </div>
  );
}
