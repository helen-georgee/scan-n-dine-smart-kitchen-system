import { createFileRoute } from "@tanstack/react-router";
import { Phone } from "@/components/ds";
import { MenuScreen } from "@/components/screens";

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
    <MenuScreen />
  ),
});
