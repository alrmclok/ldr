import { cn } from "@/lib/cn";
import { STATUS_BADGE } from "@/lib/admin/constants";
import { STATUS_LABEL } from "@/lib/orders";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_BADGE[status] ?? "bg-neutral-100 text-neutral-800",
      )}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
