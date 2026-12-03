export type AgingBucketKey = "current" | "1_15" | "16_30" | "30_plus" | "paid";

export interface AgingInfo {
  bucket: AgingBucketKey;
  daysOverdue: number;
  label: string;
  badgeClass: string;
}

export function getAgingInfo(dueDate: any, status?: string): AgingInfo {
  if (status === "paid") {
    return {
      bucket: "paid",
      daysOverdue: 0,
      label: "Pagado",
      badgeClass: "bg-emerald-100 text-emerald-700",
    };
  }
  if (!dueDate) {
    return {
      bucket: "current",
      daysOverdue: 0,
      label: "Por vencer",
      badgeClass: "bg-slate-100 text-slate-600",
    };
  }
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) {
    return {
      bucket: "current",
      daysOverdue: 0,
      label: "Por vencer",
      badgeClass: "bg-slate-100 text-slate-600",
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);

  const diffDays = Math.floor((today.getTime() - dueDay.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      bucket: "current",
      daysOverdue: 0,
      label: diffDays === 0 ? "Vence hoy" : `En ${Math.abs(diffDays)}d`,
      badgeClass: "bg-blue-50 text-blue-700",
    };
  }
  if (diffDays <= 15) {
    return {
      bucket: "1_15",
      daysOverdue: diffDays,
      label: `${diffDays}d vencido`,
      badgeClass: "bg-amber-100 text-amber-800",
    };
  }
  if (diffDays <= 30) {
    return {
      bucket: "16_30",
      daysOverdue: diffDays,
      label: `${diffDays}d vencido`,
      badgeClass: "bg-orange-100 text-orange-800",
    };
  }
  return {
    bucket: "30_plus",
    daysOverdue: diffDays,
    label: `${diffDays}d vencido`,
    badgeClass: "bg-red-100 text-red-700 font-bold",
  };
}

export function computeAgingSummary(rows: any[]) {
  const summary = {
    current: { amount: 0, count: 0 },
    "1_15": { amount: 0, count: 0 },
    "16_30": { amount: 0, count: 0 },
    "30_plus": { amount: 0, count: 0 },
  };
  for (const row of rows || []) {
    if (row.status === "paid") continue;
    const info = getAgingInfo(row.dueDate, row.status);
    if (info.bucket === "paid") continue;
    const bal = Number(row.balance || 0);
    summary[info.bucket].amount += bal;
    summary[info.bucket].count += 1;
  }
  return summary;
}
