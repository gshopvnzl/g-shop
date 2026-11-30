import type { OrderStatus, ItemStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { ITEM_STATUS_LABEL, ITEM_STATUS_STYLE, STATUS_LABEL, STATUS_STYLE } from "@/lib/constants";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge className={STATUS_STYLE[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  return <Badge className={ITEM_STATUS_STYLE[status]}>{ITEM_STATUS_LABEL[status]}</Badge>;
}
