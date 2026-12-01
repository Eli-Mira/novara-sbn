import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7c5c9e]",
  {
    variants: {
      variant: {
        primary: "bg-[#2e2535] text-[#fffaf5] hover:bg-[#463a50]",
        secondary: "bg-[#ffd3b6] text-[#3b2a27] hover:bg-[#ffc39c]",
        outline: "border border-[#cbbccb] bg-transparent text-[#2e2535] hover:bg-[#efe4ef]",
        ghost: "text-[#2e2535] hover:bg-[#efe4ef]",
        danger: "bg-[#8b2f3b] text-white hover:bg-[#742733]",
      },
      size: {
        sm: "h-9 px-3.5 text-xs",
        md: "h-11 px-5",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";

export function ButtonLink({ href, className, variant, size, children, ...props }: React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link href={href} className={cn(buttonVariants({ variant, size }), className)} {...props}>{children}</Link>;
}
