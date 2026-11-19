import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/ComingSoon";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help — Structura" },
      { name: "description", content: "Help in Structura, the construction operations platform." },
      { property: "og:title", content: "Help — Structura" },
      {
        property: "og:description",
        content: "Help in Structura, the construction operations platform.",
      },
    ],
  }),
  component: () => <ComingSoon title="Help" section="Workspace" />,
});
