import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function formatRelative(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  const diff = Math.round((date.getTime() - Date.now()) / 86400000);
  if (Math.abs(diff) > 30) return formatDate(date);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  return diff > 0 ? `in ${diff} days` : `${Math.abs(diff)} days ago`;
}

export function initials(name: string | null | undefined) {
  return (name ?? "?").split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function scoreTone(score: number | null | undefined) {
  if (score == null) return "pill-info";
  if (score >= 80) return "pill-good";
  if (score >= 60) return "pill-warn";
  return "pill-info";
}
