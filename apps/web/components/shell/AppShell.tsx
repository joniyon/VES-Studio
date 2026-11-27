"use client";

import type { ReactNode } from "react";
import type { Issue } from "@/lib/api";
import { Tabs } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Stepper } from "./Stepper";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { RightRail } from "./RightRail";
import { type StatusInfo } from "./StatusPanel";
import { SubBar } from "./SubBar";
import { TopBar } from "./TopBar";
import { STEPS, lockHint, type StepFlags, type StepId } from "./steps";

/**
 * Layout shell: left workflow, scrolling canvas, fixed navigation and right information sidebar.
 * Owns the Tabs root, so the canvas children are the existing `TabsContent` panels. Wrap in ToastProvider.
 */
export function AppShell({
  tab, onTab, flags, done, projectName, stationId, runLabel, savedAt, autosavePaused, issues, status, banners, children,
}: {
  tab: string; onTab: (t: string) => void;
  flags: StepFlags; done: Record<StepId, boolean>;
  projectName: string; stationId: string; runLabel: string | null; savedAt: number | null;
  autosavePaused?: boolean;
  issues: Issue[]; status: StatusInfo; banners?: ReactNode; children: ReactNode;
}) {
  const index = STEPS.findIndex((step) => step.id === tab);
  const previous = STEPS[index - 1];
  const next = STEPS[index + 1];
  const hint = next ? lockHint(next.id, flags) : null;
  return (
    <TooltipProvider>
      <Tabs orientation="vertical" value={tab} onValueChange={(v) => onTab(String(v))} className="h-dvh flex-col gap-0 overflow-hidden">
        <TopBar projectName={projectName} savedAt={savedAt} autosavePaused={autosavePaused} />
        <SubBar projectName={projectName} stationId={stationId} runLabel={runLabel} />
        <div className="relative flex min-h-0 flex-1">
          <aside aria-label="Workflow steps" className="w-16 shrink-0 overflow-y-auto border-r bg-card px-2 py-4 md:w-48"><p className="mb-4 px-3 text-xs font-semibold text-muted-foreground max-md:sr-only">WORKFLOW</p><Stepper flags={flags} done={done} /></aside>
          <div className="flex min-w-0 flex-1 flex-col">
          <main key={tab} className="min-h-0 min-w-0 flex-1 overflow-auto" aria-label="Canvas">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-6 pt-12 xl:pt-4">
              {children}
            </div>
          </main>
          <footer aria-label="Step navigation" className="flex shrink-0 items-center justify-between gap-3 border-t bg-card px-4 py-3">
            <Button variant="outline" disabled={!previous} onClick={() => previous && onTab(previous.id)}><ArrowLeft /> Back</Button>
            <div className="min-w-0 text-center text-xs text-muted-foreground"><p>{STEPS[index]?.label}</p>{hint && <p className="mt-1 max-w-sm text-[11px]" id="next-step-hint">{hint}</p>}</div>
            <Button disabled={!next || !!hint} aria-describedby={hint ? "next-step-hint" : undefined} onClick={() => next && onTab(next.id)}>{next ? "Next" : "Last step"}<ArrowRight /></Button>
          </footer>
          </div>
          <RightRail issues={issues} status={status} banners={banners} />
        </div>
      </Tabs>
    </TooltipProvider>
  );
}
