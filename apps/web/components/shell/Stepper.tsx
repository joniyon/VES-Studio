"use client";

import { Check } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { STEPS, lockHint, type StepFlags, type StepId } from "./steps";

/** The seven workflow tabs. Must render inside the shell's Tabs root. */
export function Stepper({ flags, done }: { flags: StepFlags; done: Record<StepId, boolean> }) {
  return (
    <TabsList variant="default" aria-label="Workflow" className="bg-transparent h-auto w-full flex-col items-stretch justify-start gap-2 p-0">
      {STEPS.map((s) => {
        const hint = lockHint(s.id, flags);
        const trigger = (
          <TabsTrigger
            value={s.id} disabled={hint != null}
            className="h-11 w-full flex-none justify-start rounded-md px-3 text-[13px] data-active:bg-muted after:hidden"
          >
            <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
            <span className="max-md:sr-only">{s.label}</span>
            {done[s.id] && <Check className="size-3.5 text-success" aria-label="completed" />}
          </TabsTrigger>
        );
        if (!hint) return <span key={s.id} className="flex w-full">{trigger}</span>;
        // a disabled tab cannot take focus or hover, so a focusable wrapper carries the explanation
        return (
          <Tip key={s.id} label={hint}>
            <span tabIndex={0} aria-label={`${s.label}, locked. ${hint}`} className={cn("flex w-full rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}>
              {trigger}
            </span>
          </Tip>
        );
      })}
    </TabsList>
  );
}
