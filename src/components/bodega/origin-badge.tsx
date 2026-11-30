import { Badge } from "@/components/ui/badge";
import { getOriginShort, getOriginStyle, type OriginOption, type PackageOrigin } from "@/lib/constants";

/** Etiqueta limpia «Origen: USA» / «Origen: Colombia» (soporta orígenes dinámicos creados en Ajustes). */
export function OriginBadge({ origin, origins }: { origin: PackageOrigin; origins?: OriginOption[] }) {
  return <Badge className={getOriginStyle(origin, origins)}>Origen: {getOriginShort(origin, origins)}</Badge>;
}
