import { Link } from "@tanstack/react-router";
import { Hammer } from "lucide-react";
import { PageHeader } from "./AppShell";

export function ComingSoon({ title, section = "Navigation" }: { title: string; section?: string }) {
  return (
    <>
      <PageHeader section={section} title={title} />
      <div className="grid place-items-center px-6 py-32 text-center">
        <div className="grid size-12 place-items-center rounded-xl border bg-muted">
          <Hammer className="size-5 text-muted-foreground" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          This section is coming soon. We're building it right now.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Back to Dashboard
        </Link>
      </div>
    </>
  );
}
