import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { QrCode, AlertTriangle, ArrowRight } from "lucide-react";
import { Badge, Button, Card, Logo, Phone, buttonVariants } from "@/components/ds";
import { BRANDS, useStore } from "@/lib/store";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Join Table — Lil kitchen" },
      { name: "description", content: "Join your table, browse the menu and order together." },
      { property: "og:title", content: "Join Table — Lil kitchen" },
      { property: "og:description", content: "Join your table, browse the menu and order together." },
    ],
  }),
  component: Join,
});

function Join() {
  const { brand, table, token, tableValid, tableError, restaurantInfo, sessionToken, orderId, guest, joinTable } = useStore();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const restaurantName = restaurantInfo?.name || BRANDS[brand].name;

  const go = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await joinTable(name);
      nav({ to: "/menu" });
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Could not join table. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <Phone>
        <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
          <div className="flex w-full max-w-md flex-col justify-center">
            <Card className="items-center gap-5 p-6 text-center">
              <Logo size={80} />
              <div className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                <QrCode className="size-7" />
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <h1 className="t-h-l">Scan Your Table QR Code</h1>
                <p className="t-body-m text-ink-2">
                  Each table has its own dedicated QR code. Scan the QR code on your table to view the menu and place your order.
                </p>
              </div>
            </Card>
          </div>
          <p className="pt-6 text-center t-caption text-ink-3">Powered by ScannDine • Contactless Dine-In</p>
        </div>
      </Phone>
    );
  }

  if (tableValid === null) {
    return (
      <Phone>
        <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
          <div className="flex flex-col items-center gap-3">
            <div className="size-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-ink-2">Verifying table QR code...</p>
          </div>
        </div>
      </Phone>
    );
  }

  if (tableValid === false) {
    return (
      <Phone>
        <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
          <div className="flex w-full max-w-md flex-col justify-center">
            <Card className="items-center gap-5 p-6 text-center">
              <div className="grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
                <AlertTriangle className="size-7" />
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <h1 className="t-h-l">Table QR Not Valid</h1>
                <p className="t-body-m text-ink-2">
                  {tableError || "This QR code does not match an active table. Please scan the QR code on your table again."}
                </p>
              </div>
            </Card>
          </div>
          <p className="pt-6 text-center t-caption text-ink-3">Powered by ScannDine • Contactless Dine-In</p>
        </div>
      </Phone>
    );
  }

  return (
    <Phone>
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
        <div className="flex w-full max-w-md flex-col justify-center">
          <Card className="items-center gap-6 p-6 text-center">
            <Logo size={80} />
            <div className="flex flex-col items-center gap-2">
              <h1 className="t-h-l">{restaurantName}</h1>
              <Badge tone="table">Table {table}</Badge>
            </div>
            <p className="t-body-m text-ink-2">Welcome! You're dining at Table {table}.</p>

            {sessionToken && orderId && guest ? (
              <div className="flex w-full flex-col gap-3">
                <Link to="/menu" className={buttonVariants({ block: true })}>
                  Continue as {guest} <ArrowRight className="size-4" />
                </Link>
              </div>
            ) : (
              <form
                className="flex w-full flex-col gap-3 text-left"
                onSubmit={(e) => {
                  e.preventDefault();
                  go();
                }}
              >
                <label htmlFor="name" className="t-body-m font-semibold">
                  What's your name?
                </label>
                <input
                  id="name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  disabled={loading}
                  className="h-14 rounded-md border border-line bg-surface px-4 t-body-l font-normal outline-none focus:border-[1.5px] focus:border-brand"
                />
                <Button type="submit" block disabled={!name.trim() || loading} loading={loading}>
                  Join Table & View Menu
                </Button>
              </form>
            )}
          </Card>
        </div>
        <p className="pt-6 text-center t-caption text-ink-3">Powered by ScannDine • Contactless Dine-In</p>
      </div>
    </Phone>
  );
}
