import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/ComingSoon";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Structura" },
      {
        name: "description",
        content: "Settings in Structura, the construction operations platform.",
      },
      { property: "og:title", content: "Settings — Structura" },
      {
        property: "og:description",
        content: "Settings in Structura, the construction operations platform.",
      },
    ],
  }),
  component: () => <ComingSoon title="Settings" section="Workspace" />,
});
