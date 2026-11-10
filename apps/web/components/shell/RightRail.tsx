"use client";

import { useState, type ReactNode } from "react";
import { Bell, X } from "lucide-react";
import type { Issue } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { StatusPanel, type StatusInfo } from "./StatusPanel";
import { NotificationList } from "./ToastHost";
import { cn } from "@/lib/utils";

export function RightRail({ issues, status, banners }: { issues: Issue[]; status: StatusInfo; banners?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button className="absolute right-3 top-2 z-30 xl:hidden" size="icon" variant="outline" aria-label="Notifications and information" aria-expanded={open} aria-controls="information-sidebar" onClick={() => setOpen(!open)}><Bell />{issues.some((issue) => issue.severity !== "INFO") && <span className="absolute right-0 top-0 size-2 rounded-full bg-warning" aria-label="Data checks need attention" />}</Button>
    <aside onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }} id="information-sidebar" aria-label="Notifications and information" className={cn("w-72 shrink-0 overflow-y-auto border-l bg-card p-4 xl:block", open ? "absolute inset-y-0 right-0 z-40 shadow-lg" : "hidden")}>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Notifications & info</h2><Button className="xl:hidden" size="icon-xs" variant="ghost" aria-label="Close information sidebar" onClick={() => setOpen(false)}><X /></Button></div>
      <div className="grid gap-5">
        {banners}
        <NotificationList />
        <section><h3 className="mb-2 text-xs font-medium">Data checks</h3>
          {issues.length ? <ul className="grid gap-2">{issues.map((issue, index) => <li key={index} className="rounded-lg border p-3 text-xs"><span className={cn("mb-1 block font-medium", issue.severity === "ERROR" ? "text-destructive" : issue.severity === "WARNING" ? "text-warning" : "text-muted-foreground")}>{issue.severity}</span>{issue.message}{issue.row != null && <span className="block font-mono text-muted-foreground">Row {issue.row}</span>}</li>)}</ul> : <p className="text-xs text-muted-foreground">No data checks yet. Load and process a file to begin.</p>}
        </section>
        <section><h3 className="mb-2 text-xs font-medium">Session status</h3><StatusPanel info={status} /></section>
      </div>
    </aside>
  </>;
}
