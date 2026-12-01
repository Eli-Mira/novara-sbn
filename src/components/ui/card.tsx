import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card p-5 md:p-6", className)} {...props} />;
}
export function CardHeader({ title, eyebrow, action, description, className }: { title: React.ReactNode; eyebrow?: string; action?: React.ReactNode; description?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h2 className="text-lg font-bold leading-tight tracking-tight">{title}</h2>
        {description ? <p className="mt-1 text-sm text-[#645a6d]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
export function Badge({ children, tone = "default", className }: { children: React.ReactNode; tone?: "default" | "good" | "warn" | "info" | "danger"; className?: string }) {
  const tones = { default: "", good: "pill-good", warn: "pill-warn", info: "pill-info", danger: "pill-danger" };
  return <span className={cn("pill", tones[tone], className)}>{children}</span>;
}
export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#cbbccb] bg-[#fffaf5]/60 p-6 text-center">
      <p className="font-semibold">{title}</p>
      {children ? <div className="mx-auto mt-1 max-w-md text-sm text-[#645a6d]">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
export function Progress({ value, label }: { value: number; label?: string }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      {label ? <div className="mb-1 flex justify-between text-xs text-[#645a6d]"><span>{label}</span><span>{safe}%</span></div> : null}
      <div className="h-2 overflow-hidden rounded-full bg-[#eadfe9]" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "Progress"}>
        <div className="h-full rounded-full bg-[#7c5c9e]" style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}
export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const letters = name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  // Avatars are tiny, already uploaded at display size, and can come from the private artifact route.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" width={size} height={size} className="rounded-full object-cover" /> : (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#d9cdf2] font-bold text-[#4d3870]" style={{ width: size, height: size, fontSize: size * 0.34 }}>{letters}</span>
  );
}