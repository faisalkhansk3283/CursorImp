import * as React from "react";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Card({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-soft">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold tracking-wide text-slate-700">
          {title}
        </h2>
        {right}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function Badge({
  color,
  children,
}: {
  color: "green" | "yellow" | "red" | "slate";
  children: React.ReactNode;
}) {
  const cls =
    color === "green"
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : color === "yellow"
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : color === "red"
          ? "bg-rose-50 text-rose-800 ring-rose-200"
          : "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        cls,
      )}
    >
      {children}
    </span>
  );
}

export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className="group relative inline-flex items-center">
      {children}
      <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-64 -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 opacity-0 shadow-soft transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </span>
  );
}

export function ConfidenceBar({ value }: { value: number }) {
  const v = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const color =
    v >= 0.8 ? "bg-emerald-500" : v >= 0.55 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
        <span>Confidence</span>
        <span className="font-medium">{Math.round(v * 100)}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${v * 100}%` }} />
      </div>
    </div>
  );
}

