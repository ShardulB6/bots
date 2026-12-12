import { createFileRoute } from "@tanstack/react-router";

import { MarketPage } from "../components/market/MarketPage";

export const Route = createFileRoute("/_chat/market")({
  component: MarketPage,
});
