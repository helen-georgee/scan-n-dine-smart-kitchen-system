import { createFileRoute } from "@tanstack/react-router";
import { MenuScreen } from "@/components/screens";
import { TableSessionGuard } from "@/components/TableSessionGuard";

export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "Menu — Lil kitchen" },
      { name: "description", content: "Browse the menu and add dishes to your shared table cart." },
      { property: "og:title", content: "Menu — Lil kitchen" },
      { property: "og:description", content: "Browse the menu and add dishes to your shared table cart." },
    ],
  }),
  component: () => (
    <TableSessionGuard>
      <MenuScreen />
    </TableSessionGuard>
  ),
});
