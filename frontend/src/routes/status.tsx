import { createFileRoute } from "@tanstack/react-router";
import { StatusScreen } from "@/components/screens";
import { TableSessionGuard } from "@/components/TableSessionGuard";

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
    <TableSessionGuard>
      <StatusScreen />
    </TableSessionGuard>
  ),
});
