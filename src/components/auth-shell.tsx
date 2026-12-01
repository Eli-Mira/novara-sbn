import Link from "next/link";
import { Card } from "@/components/ui/card";

export function AuthShell({ eyebrow, title, description, children, footer }: { eyebrow: string; title: string; description: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#645a6d]">{description}</p>
        </div>
        <Card className="p-5 md:p-7">{children}</Card>
        {footer ? <div className="mt-5 text-center text-xs text-[#645a6d]">{footer}</div> : null}
        <p className="mt-6 text-center text-xs text-[#645a6d]"><Link href="/" className="underline underline-offset-2">← Back to Novara</Link></p>
      </div>
    </div>
  );
}