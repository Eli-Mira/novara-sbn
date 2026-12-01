import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("h-11 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm text-[#2e2535] placeholder:text-[#8a7d8d] focus-visible:border-[#7c5c9e]", className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn("min-h-28 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 py-2.5 text-sm text-[#2e2535] placeholder:text-[#8a7d8d] focus-visible:border-[#7c5c9e]", className)} {...props} />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn("h-11 w-full rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm text-[#2e2535] focus-visible:border-[#7c5c9e]", className)} {...props} />
));
Select.displayName = "Select";

export function Field({ label, htmlFor, hint, error, children, optional }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-semibold">{label}{optional ? <span className="font-normal text-[#645a6d]"> (optional)</span> : null}</label>
        {hint ? <span className="text-xs text-[#645a6d]">{hint}</span> : null}
      </div>
      {children}
      {error ? <p className="text-xs font-medium text-[#8b2f3b]" role="alert">{error}</p> : null}
    </div>
  );
}

export function Checkbox({ label, description, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#e2d5e2] bg-[#fffaf5] p-3.5 text-sm">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-[#2e2535]" {...props} />
      <span><span className="font-medium">{label}</span>{description ? <span className="mt-0.5 block text-xs leading-relaxed text-[#645a6d]">{description}</span> : null}</span>
    </label>
  );
}
