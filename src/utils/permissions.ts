import type { AdminSection } from "../types/admin.ts";

const sections: Record<AdminSection, string[]> = {
  overview: ["analytics.read", "finance.read", "orders.read"],
  buyers: ["users.read", "users.manage"],
  merchants: ["stores.read", "stores.manage", "benefits.manage"],
  orders: ["orders.read", "shipping.operate"],
  disputes: ["cases.read", "cases.triage"],
  finance: ["finance.read", "finance.operate", "finance.reconcile"],
  catalog: [
    "catalog.read",
    "catalog.manage",
    "reviews.triage",
    "reviews.moderate",
  ],
  marts: ["analytics.read", "catalog.read"],
  team: ["staff.read", "staff.manage", "audit.read"],
};
export function allowedSections(permissions: string[]): AdminSection[] {
  return (Object.keys(sections) as AdminSection[]).filter((section) =>
    sections[section].some((p) => permissions.includes(p)),
  );
}
export function accessLabel(permissions: string[]) {
  if (permissions.includes("staff.manage")) return "Staff administrator";
  return "Verified staff";
}
