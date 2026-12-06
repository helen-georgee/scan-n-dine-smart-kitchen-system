import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Badge, Button, Card, Logo, Phone } from "@/components/ds";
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
  const { brand, table, joinTable } = useStore();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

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

  return (
    <Phone>
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
        <div className="flex w-full max-w-md flex-col justify-center">
          <Card className="items-center gap-6 p-6 text-center">
            <Logo size={80} />
            <div className="flex flex-col items-center gap-2">
              <h1 className="t-h-l">{BRANDS[brand].name}</h1>
              <Badge tone="table">Table {table}</Badge>
            </div>
            <p className="t-body-m text-ink-2">Welcome! You're dining at Table {table}.</p>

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
          </Card>
        </div>
        <p className="pt-6 text-center t-caption text-ink-3">Powered by ScannDine • Contactless Dine-In</p>
      </div>
    </Phone>
  );
}
