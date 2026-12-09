// src/lib/pb.js
import PocketBase from "pocketbase";

export const PB_URL = (import.meta.env.VITE_POCKETBASE_URL || "")
  .trim()
  .replace(/\/$/, "");

export const isPocketBaseEnabled = Boolean(PB_URL);

export const pb = isPocketBaseEnabled ? new PocketBase(PB_URL) : null;

if (pb) {
  pb.autoCancellation(false);
}

export function computeInitials(nameOrEmail) {
  const clean = String(nameOrEmail || "").trim();
  if (!clean) return "US";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function normalizeUser(record) {
  if (!record) return null;
  const displayName =
    record.name?.trim() ||
    record.username?.trim() ||
    record.email?.split("@")[0] ||
    "Contributor";
  return {
    id: record.id,
    name: displayName,
    email: record.email || "",
    initials: record.initials?.trim() || computeInitials(displayName),
    created_at: record.created || record.created_at || new Date().toISOString(),
  };
}
