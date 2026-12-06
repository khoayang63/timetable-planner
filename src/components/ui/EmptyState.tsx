import * as React from "react";
import { cn } from "../../lib/cn";

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-4 py-8 text-center",
        className,
      )}
    >
      <div className="text-muted-foreground">{icon}</div>
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {description ? <div className="max-w-md text-micro text-muted-foreground">{description}</div> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
