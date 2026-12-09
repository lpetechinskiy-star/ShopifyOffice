import { APPROVAL_STATUS_LABEL, type ApprovalStatus } from "@/lib/domain/approval";
import { Badge } from "@/components/ui/badge";

const VARIANT: Record<ApprovalStatus, "warning" | "brand" | "outline" | "danger" | "info"> = {
  pending: "warning",
  approved: "brand",
  executed: "brand",
  rejected: "outline",
  failed: "danger",
  invalidated: "danger",
};

export function ApprovalStatusBadge({ status }: { status: string }) {
  const s = (status in APPROVAL_STATUS_LABEL ? status : "pending") as ApprovalStatus;
  return <Badge variant={VARIANT[s]}>{APPROVAL_STATUS_LABEL[s]}</Badge>;
}
