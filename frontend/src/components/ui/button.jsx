import { cn } from "../../lib/utils";

const variants = {
  default:
    "bg-slate-900 text-white shadow-sm shadow-slate-900/10 hover:bg-slate-800 focus-visible:ring-slate-300",
  secondary:
    "border-slate-200 bg-white text-slate-900 hover:bg-slate-50 focus-visible:ring-slate-200",
  outline:
    "border-slate-200 bg-white text-slate-900 hover:bg-slate-50 focus-visible:ring-slate-200",
  destructive:
    "border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-600/10 hover:bg-rose-700 focus-visible:ring-rose-200",
  ghost: "bg-transparent text-slate-700 hover:bg-slate-100 focus-visible:ring-slate-200",
};

const sizes = {
  default: "h-11 px-4 py-2.5 text-sm",
  sm: "h-9 px-3 text-sm",
  lg: "h-12 px-6 text-base",
};

export function Button({ className, variant = "default", size = "default", asChild = false, ...props }) {
  const Comp = asChild ? "span" : "button";

  return (
    <Comp
      className={cn(
        "inline-flex items-center justify-center rounded-xl border font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      type={asChild ? undefined : props.type || "button"}
      {...props}
    />
  );
}
