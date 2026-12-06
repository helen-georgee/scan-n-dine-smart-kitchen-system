import { cva, type VariantProps } from "class-variance-authority";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft, ArrowRight, Bell, Check, ChevronDown, Loader2, Minus, Plus, ReceiptText, ShoppingBag, Trash2, X,
} from "lucide-react";
import { useState, useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BRANDS, money, useStore, getImageForCategory, type Stage, type Tag } from "@/lib/store";

/* ---------- Responsive page wrapper (Clean Web Layout, No Phone Bezel) ---------- */
export function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-screen w-full bg-slate-50 flex justify-center">
      <div className={cn("w-full max-w-xl min-h-screen bg-white shadow-sm flex flex-col", className)}>
        {children}
      </div>
    </div>
  );
}

/* ---------- Button ---------- */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md t-body-l font-semibold transition-colors active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40 select-none",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand hover:bg-brand-hover active:bg-brand-hover",
        secondary: "bg-surface text-brand border-[1.5px] border-brand hover:bg-brand-soft",
        tertiary: "text-brand hover:bg-brand-soft",
        destructive: "bg-danger text-on-brand hover:opacity-90",
        neutral: "bg-surface text-ink border border-line hover:bg-surface-muted",
      },
      size: { l: "h-14 px-6", m: "h-11 px-5", s: "h-9 px-4 text-sm" },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "l" },
  },
);
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { loading?: boolean; icon?: ReactNode };
export function Button({ variant, size, block, loading, icon, className, children, ...p }: BtnProps) {
  return (
    <button className={cn(buttonVariants({ variant, size, block }), className)} {...p}>
      {loading ? <Loader2 className="size-5 animate-spin" /> : (<>{icon}{children}</>)}
    </button>
  );
}

/* ---------- Chip ---------- */
export function Chip({ selected, disabled, children, onClick }: { selected?: boolean; disabled?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-[38px] shrink-0 items-center gap-1 rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-40",
        selected ? "border-[1.5px] border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink-2 hover:border-line-strong",
      )}
    >
      {children}
    </button>
  );
}

/* ---------- Badge ---------- */
const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-1 t-caption whitespace-nowrap", {
  variants: {
    tone: {
      table: "bg-gray-900 text-on-brand",
      guest: "bg-surface-muted text-ink-2",
      brand: "bg-brand-soft text-brand",
      veg: "bg-success-soft text-success",
      spicy: "bg-danger-soft text-danger",
      gf: "bg-warning-soft text-warning",
      info: "bg-info-soft text-info",
      success: "bg-success-soft text-success",
      warning: "bg-warning-soft text-warning",
    },
  },
  defaultVariants: { tone: "guest" },
});
export function Badge({ tone, children, className }: VariantProps<typeof badgeVariants> & { children: ReactNode; className?: string }) {
  return <span className={cn(badgeVariants({ tone }), className)}>{children}</span>;
}
export function TagBadge({ tag }: { tag: Tag }) {
  const map = { Veg: ["veg", "🌱 Veg"], Spicy: ["spicy", "🌶 Spicy"], GF: ["gf", "GF"] } as const;
  const entry = map[tag];
  if (!entry) return null;
  const [tone, label] = entry;
  return <Badge tone={tone} className="px-2 py-0.5">{label}</Badge>;
}

/* ---------- Card ---------- */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-3 rounded-lg bg-surface p-4 shadow-e1", className)}>{children}</div>;
}

/* ---------- Logo / Avatar ---------- */
export function Logo({ size = 40 }: { size?: number }) {
  const { brand } = useStore();
  const [imgErr, setImgErr] = useState(false);
  const logoSrc = "/images/lil-kitchen-logo.jpg";

  if (imgErr) {
    return (
      <div
        style={{ width: size, height: size, fontSize: size * 0.34 }}
        className="grid shrink-0 place-items-center rounded-full bg-brand font-bold tracking-tight text-on-brand shadow-sm"
      >
        {BRANDS[brand]?.initials || "LK"}
      </div>
    );
  }

  return (
    <img
      src={logoSrc}
      alt={BRANDS[brand]?.name || "Lil kitchen"}
      onError={() => setImgErr(true)}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-cover border border-line shadow-sm"
    />
  );
}
const AV = ["bg-brand text-on-brand", "bg-gray-700 text-on-brand", "bg-brand-accent text-gray-900"];
export function Avatar({ name, i = 0, size = 28, ring }: { name: string; i?: number; size?: number; ring?: boolean }) {
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold", AV[i % 3], ring && "ring-2 ring-surface")}
    >
      {name[0]?.toUpperCase()}
    </div>
  );
}

/* ---------- Header/Restaurant ---------- */
export function RestaurantHeader({ compact }: { compact?: boolean }) {
  const { brand, table, guest, others } = useStore();
  const displayName = guest || "Guest";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="h-[env(safe-area-inset-top)]" />
      <div className="flex h-16 items-center justify-between gap-3 px-4">
        {/* Left: Restaurant Logo + Table Info */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Logo size={52} />
          <div className="min-w-0">
            <div className="truncate t-h-m leading-5">{BRANDS[brand]?.name || "Lil kitchen"}</div>
            <Badge tone="table" className="mt-0.5 px-2 py-0">Table {table}</Badge>
          </div>
        </div>

        {/* Right: Dynamic Guest & Companions (No fake names) */}
        <div className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3 py-1">
          <div className="flex -space-x-1.5">
            <Avatar name={displayName} ring size={28} />
            {!compact && others && others.map((o, i) => (
              <Avatar key={o} name={o} i={i + 1} ring size={28} />
            ))}
          </div>
          <span className="text-left t-caption leading-tight">
            <span className="block text-ink-3">
              {others && others.length > 0 ? `${others.length + 1} at table` : "Ordering as"}
            </span>
            <span className="flex items-center font-semibold text-ink truncate max-w-[100px]">
              {displayName}
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}

/* ---------- Top app bar ---------- */
export function AppBar({ title, back, right }: { title: string; back: "/menu" | "/status" | "/cart"; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface px-2">
      <Link to={back} aria-label="Back" className="grid size-11 place-items-center rounded-full hover:bg-surface-muted">
        <ArrowLeft className="size-5" strokeWidth={1.75} />
      </Link>
      <h1 className="flex-1 t-h-m">{title}</h1>
      <div className="pr-2">{right}</div>
    </header>
  );
}

/* ---------- Stepper/Quantity ---------- */
export function QtyStepper({ value, onChange, min = 0 }: { value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="inline-flex h-9 items-center rounded-full bg-gray-100">
      <button aria-label="Decrease" onClick={() => onChange(Math.max(min, value - 1))} className="grid size-9 place-items-center text-ink">
        <Minus className="size-4" strokeWidth={2} />
      </button>
      <span className="w-6 text-center t-body-l font-bold tabular">{value}</span>
      <button aria-label="Increase" onClick={() => onChange(value + 1)} className="grid size-9 place-items-center text-ink">
        <Plus className="size-4" strokeWidth={2} />
      </button>
    </div>
  );
}

/* ---------- Card/MenuItem ---------- */
export function MenuItemCard({
  name, desc, price, img, tags, inCart, onOpen, onQty, category,
}: { name: string; desc: string; price: number; img: string; tags: Tag[]; inCart?: number; onOpen: () => void; onQty?: (n: number) => void; category?: string }) {
  const [imgSrc, setImgSrc] = useState(img);

  useEffect(() => {
    setImgSrc(img);
  }, [img]);

  return (
    <div onClick={onOpen} role="button" className="flex cursor-pointer gap-3 rounded-lg bg-surface p-3 shadow-e1 transition-shadow hover:shadow-md">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="t-body-l font-bold">{name}</div>
        <p className="line-clamp-2 t-body-m text-ink-2">{desc}</p>
        <div className="mt-auto flex items-center gap-2 pt-1">
          <span className="t-body-l font-bold tabular">{money(price)}</span>
          {tags.map((t) => <TagBadge key={t} tag={t} />)}
        </div>
      </div>
      <div className="relative shrink-0">
        <img
          src={imgSrc}
          alt={name}
          loading="lazy"
          onError={() => setImgSrc(getImageForCategory(category || "")) }
          width={88}
          height={88}
          className="size-[88px] rounded-md object-cover"
        />
        <div className="absolute -bottom-2 -right-2" onClick={(e) => e.stopPropagation()}>
          {inCart && onQty ? (
            <div className="rounded-full bg-surface shadow-e1"><QtyStepper value={inCart} onChange={onQty} /></div>
          ) : (
            <button aria-label={`Add ${name}`} onClick={onOpen} className="grid size-9 place-items-center rounded-full bg-brand text-on-brand shadow-e1 ring-2 ring-surface">
              <Plus className="size-5" strokeWidth={2.25} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- OptionTile ---------- */
export function OptionTile({
  title, desc, icon, selected, kind = "radio", trailing, onClick, className,
}: { title: string; desc?: string; icon?: ReactNode; selected?: boolean; kind?: "radio" | "check" | "none"; trailing?: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex min-h-[60px] w-full items-center gap-3 rounded-md border px-3.5 py-2.5 text-left transition-colors",
        selected ? "border-[1.5px] border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
        className,
      )}
    >
      {icon && <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", selected ? "bg-surface text-brand" : "bg-surface-muted text-ink-2")}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block t-body-l leading-5">{title}</span>
        {desc && <span className="block t-caption font-normal text-ink-2">{desc}</span>}
      </span>
      {trailing && <span className="t-body-m text-ink-2 tabular">{trailing}</span>}
      {kind === "radio" && (
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", selected ? "border-brand" : "border-line-strong")}>
          {selected && <span className="size-2.5 rounded-full bg-brand" />}
        </span>
      )}
      {kind === "check" && (
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-[6px] border-2", selected ? "border-brand bg-brand text-on-brand" : "border-line-strong")}>
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

/* ---------- ModifierGroup ---------- */
export function ModifierGroup({ title, rule, required, children }: { title: string; rule: string; required?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="t-h-m">{title}</h3>
        <Badge tone={required ? "warning" : "guest"}>{rule}</Badge>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

/* ---------- StickyCartBar ---------- */
export function StickyCartBar({ items, total }: { items: number; total: number }) {
  return (
    <div className="pointer-events-none sticky bottom-0 z-20 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
      <Link
        to="/cart"
        className="pointer-events-auto flex h-14 items-center justify-between rounded-full bg-brand px-5 text-on-brand shadow-e2 transition-colors hover:bg-brand-hover"
      >
        <span className="flex items-center gap-2.5">
          <span className="relative">
            <ShoppingBag className="size-5" strokeWidth={1.75} />
          </span>
          <span className="rounded-full bg-surface/20 px-2 py-0.5 t-caption">{items} items</span>
          <span className="t-body-l font-semibold">View Table Cart</span>
        </span>
        <span className="flex items-center gap-1.5 t-body-l font-bold tabular">
          {money(total)} <ArrowRight className="size-5" strokeWidth={2} />
        </span>
      </Link>
    </div>
  );
}

/* ---------- Stepper/OrderProgress ---------- */
const STEPS = ["Received", "Preparing", "Ready", "Served"];
export function OrderProgress({ stage }: { stage: Stage }) {
  return (
    <div className="flex items-start">
      {STEPS.map((s, i) => {
        const done = i < stage || stage === 3;
        const active = i === stage && stage !== 3;
        return (
          <div key={s} className="relative flex flex-1 flex-col items-center gap-2">
            {i > 0 && <div className={cn("absolute top-[13px] h-[3px] rounded-full", i <= stage ? "bg-brand" : "bg-gray-200")} style={{ left: "calc(-50% + 18px)", right: "calc(50% + 18px)" }} />}
            <div
              className={cn(
                "relative z-10 grid size-7 place-items-center rounded-full",
                done && "bg-brand text-on-brand",
                active && "border-[2.5px] border-brand bg-surface",
                !done && !active && "border-2 border-gray-300 bg-surface",
              )}
            >
              {done && <Check className="size-4" strokeWidth={3} />}
              {active && (
                <span className="relative grid place-items-center">
                  <span className="absolute size-2.5 rounded-full bg-brand animate-pulse-ring" />
                  <span className="size-2.5 rounded-full bg-brand" />
                </span>
              )}
            </div>
            <span className={cn("t-caption", active ? "font-bold text-ink" : done ? "text-ink-2" : "text-ink-3")}>{s}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Card/WaitTime ---------- */
export function WaitTimeCard({ value = "12-15 min", helper = "The kitchen is working on your table's order." }: { value?: string; helper?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-lg bg-brand-soft p-4">
      <span className="relative grid size-10 shrink-0 place-items-center">
        <span className="absolute size-3 rounded-full bg-brand-accent animate-pulse-ring" />
        <span className="absolute size-3 rounded-full bg-brand-accent animate-pulse-ring [animation-delay:0.9s]" />
        <span className="size-3 rounded-full bg-brand-accent" />
      </span>
      <div>
        <div className="t-overline text-brand">Estimated wait</div>
        <div className="t-h-l tabular">{value}</div>
        <p className="t-body-m text-ink-2">{helper}</p>
      </div>
    </div>
  );
}

/* ---------- ListItem/CartItem ---------- */
export function CartItemRow({
  img, name, notes, guest, price, qty, onQty, readOnly, category,
}: { img: string; name: string; notes?: string; guest: string; price: number; qty: number; onQty?: (n: number) => void; readOnly?: boolean; category?: string }) {
  const [cartImg, setCartImg] = useState(img);

  useEffect(() => {
    setCartImg(img);
  }, [img]);

  return (
    <div className="flex items-start gap-3">
      <img
        src={cartImg}
        alt={name}
        loading="lazy"
        onError={() => setCartImg(getImageForCategory(category || "")) }
        width={56}
        height={56}
        className="size-14 shrink-0 rounded-sm object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="t-body-l leading-5">{name}{readOnly && <span className="text-ink-3"> ×{qty}</span>}</div>
        {notes && <p className="t-body-m text-ink-2">{notes}</p>}
        <Badge tone={readOnly ? "guest" : "brand"} className="self-start">Added by {guest}</Badge>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="t-body-l font-bold tabular">{money(price * qty)}</span>
        {!readOnly && onQty && (
          <div className="flex items-center gap-1">
            <button aria-label="Remove" onClick={() => onQty(0)} className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-danger-soft hover:text-danger">
              <Trash2 className="size-4" strokeWidth={1.75} />
            </button>
            <QtyStepper value={qty} onChange={onQty} min={1} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Dock/TableService ---------- */
export function TableServiceDock({ onWaiter, highlightBill }: { onWaiter: () => void; highlightBill?: boolean }) {
  return (
    <div className="pointer-events-none sticky bottom-0 z-20 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
      <div className={cn("pointer-events-auto flex gap-2 rounded-xl bg-surface p-2 shadow-e2", highlightBill && "ring-2 ring-brand")}>
        <Button variant="secondary" size="m" block className="flex-1" icon={<Bell className="size-5" strokeWidth={1.75} />} onClick={onWaiter}>
          Call Waiter
        </Button>
        <Link to="/bill" className={cn(buttonVariants({ variant: "primary", size: "m" }), "flex-1")}>
          <ReceiptText className="size-5" strokeWidth={1.75} /> Request Bill
        </Link>
      </div>
    </div>
  );
}

/* ---------- BottomSheet ---------- */
export function BottomSheet({ open, onClose, children, footer, size = "tall" }: { open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: "compact" | "tall" | "full" }) {
  if (!open) return null;
  const h = { compact: "max-h-[60%]", tall: "max-h-[92%]", full: "h-full" }[size];
  return (
    <div className="fixed inset-0 z-50 md:absolute">
      <div className="absolute inset-0 bg-scrim animate-in fade-in" onClick={onClose} />
      <div className={cn("absolute inset-x-0 bottom-0 flex flex-col rounded-t-xl bg-surface shadow-e3 animate-sheet", h)}>
        <div className="flex justify-center pb-1 pt-2.5"><span className="h-1 w-10 rounded-full bg-gray-300" /></div>
        <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="border-t border-line bg-surface px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">{footer}</div>}
      </div>
    </div>
  );
}
export function CloseFab({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="Close" onClick={onClick} className="grid size-11 place-items-center rounded-full bg-surface text-ink shadow-e1">
      <X className="size-5" strokeWidth={1.75} />
    </button>
  );
}

/* ---------- Row/Price ---------- */
export function PriceRow({ label, amount, total, muted }: { label: ReactNode; amount: string; total?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between", total ? "t-h-m font-bold" : "t-body-m", muted && "text-ink-2")}>
      <span>{label}</span>
      <span className="tabular">{amount}</span>
    </div>
  );
}
export function Divider({ dashed }: { dashed?: boolean }) {
  return dashed ? <div className="dashed-line w-full" /> : <div className="h-px w-full bg-line" />;
}

/* ---------- Sticky action bar ---------- */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 flex flex-col gap-1 border-t border-line bg-surface px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-e2">
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between pt-2">
      <h2 className="t-h-m">{children}</h2>
      {right}
    </div>
  );
}
