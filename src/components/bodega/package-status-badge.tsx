import type { PackageStatus } from "@prisma/client";
import type { PackageOrigin } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { PACKAGE_STATUS_STYLE } from "@/lib/constants";
import { getPackageStatusLabel } from "@/lib/package-labels";

/** El texto depende del origen (p. ej. «En bodega / Aduana USA» vs «En aduana / China»). */
export function PackageStatusBadge({ status, origin = "CHINA" }: { status: PackageStatus; origin?: PackageOrigin }) {
  return <Badge className={PACKAGE_STATUS_STYLE[status]}>{getPackageStatusLabel(status, origin)}</Badge>;
}
