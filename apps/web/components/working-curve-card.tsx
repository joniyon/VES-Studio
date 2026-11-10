"use client";

import type { WorkingPreview } from "@/lib/api";
import { Switch } from "@/components/ui/switch";

export function WorkingCurveCard({
  useRawData, onRawDataChange, preview, available, disabled,
}: {
  useRawData: boolean;
  onRawDataChange: (raw: boolean) => void;
  preview: WorkingPreview | null;
  available: boolean;
  disabled?: boolean;
}) {
  if (!available) return (
    <p className="text-sm text-muted-foreground">Raw measurements will be used. Automatic smoothing is available for Schlumberger, Wenner and pole-pole soundings.</p>
  );
  return (
    <section aria-label="Curve smoothing" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
      <div className="grid gap-1">
        <p className="text-sm font-medium">{useRawData ? "Using raw data" : "Automatic smoothing on"}</p>
        <p className="max-w-xl text-xs text-muted-foreground">
          {useRawData ? "The next inversion will fit your original measurements." : "Repeated spacings are averaged and a 3-point weighted smoothing is applied. Original measurements stay visible."}
        </p>
        {!useRawData && preview?.error && <p role="alert" className="text-xs text-destructive">{preview.error}</p>}
        {!useRawData && preview && !preview.error && <p className="text-xs text-muted-foreground">Prepared curve: {preview.spacing.length} points. Compare raw and fitted misfit in the results.</p>}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={useRawData} onCheckedChange={onRawDataChange} disabled={disabled} aria-label="Use raw data" />
        Use raw data
      </label>
    </section>
  );
}
