import { createFileRoute } from "@tanstack/react-router";
import { Phone } from "@/components/ds";
import { StatusScreen } from "@/components/screens";

export const Route = createFileRoute("/status")({
  head: () => ({
    meta: [
      { title: "Order Status — Lil kitchen" },
      { name: "description", content: "Follow your table's order live from kitchen to table." },
      { property: "og:title", content: "Order Status — Lil kitchen" },
      { property: "og:description", content: "Follow your table's order live from kitchen to table." },
    ],
  }),
  component: () => (
    <StatusScreen />
  ),
});
