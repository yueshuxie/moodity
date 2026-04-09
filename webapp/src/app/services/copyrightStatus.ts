import { MusicCopyrightStatus } from "./api";

export type CopyrightDisplayStatus =
  | "unclaimed"
  | "processing"
  | "claimed"
  | "anchored";

export interface CopyrightStatusMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  actionLabel: string;
}

export function resolveCopyrightDisplayStatus(
  value?: Pick<MusicCopyrightStatus, "status" | "isCertified"> | null,
): CopyrightDisplayStatus {
  if (!value) return "unclaimed";
  if (value.isCertified || value.status === "anchored") return "anchored";
  if (value.status === "claim_requested" || value.status === "processing") {
    return "processing";
  }
  if (value.status === "claimed") return "claimed";
  return "unclaimed";
}

export function getCopyrightStatusMeta(
  status: CopyrightDisplayStatus,
): CopyrightStatusMeta {
  switch (status) {
    case "processing":
      return {
        label: "版权声明处理中",
        shortLabel: "处理中",
        description: "正在提交或确认，请稍候",
        badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
        actionLabel: "查看进度",
      };
    case "claimed":
      return {
        label: "已提交声明，等待锚定",
        shortLabel: "等待锚定",
        description: "链上声明已完成，正在生成最终证明",
        badgeClass: "bg-indigo-50 text-indigo-700 border border-indigo-200",
        actionLabel: "查看进度",
      };
    case "anchored":
      return {
        label: "已完成版权认证",
        shortLabel: "已认证",
        description: "已生成可追溯版权证明",
        badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
        actionLabel: "查看证书",
      };
    case "unclaimed":
    default:
      return {
        label: "未声明",
        shortLabel: "未声明",
        description: "建议为这首音乐生成版权声明",
        badgeClass: "bg-gray-50 text-gray-600 border border-gray-200",
        actionLabel: "立即保护",
      };
  }
}
