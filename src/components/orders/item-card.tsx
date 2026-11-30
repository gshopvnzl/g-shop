import type { Order, OrderItem, ItemImage } from "@prisma/client";
import { ExternalLink, ImageOff, X } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ItemFields } from "@/components/orders/item-fields";
import { ItemImageUploader } from "@/components/orders/item-image-uploader";
import { ItemStatusBadge } from "@/components/orders/status-badge";
import { deleteItem, deleteItemImage, setItemStatus, updateItem } from "@/actions/order-items";
import { formatMoney } from "@/lib/utils";
import { D, round2 } from "@/lib/totals";

type Props = { item: OrderItem & { images: ItemImage[] }; order: Pick<Order, "status" | "currency"> };

export function ItemCard({ item, order }: Props) {
  const draft = order.status === "DRAFT";
  const canMark = order.status === "APPROVED" || order.status === "PURCHASED";
  const lineTotal = round2(D(item.unitPrice.toString()).times(item.quantity)).toFixed(2);
  const detail = [item.size && `Talla ${item.size}`, item.color, item.variant].filter(Boolean).join(" · ");

  return (
    <li className="rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex shrink-0 gap-2">
          {item.images.length === 0 ? (
            <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed text-muted-foreground" title="Sin fotos">
              <ImageOff className="h-6 w-6" />
            </div>
          ) : null}
          {item.images.map((img) => (
            <div key={img.id} className="group relative">
              <a href={img.url} target="_blank" rel="noreferrer">
                <img src={img.url} alt={`Foto de ${item.title}`} className="h-24 w-24 rounded-md border object-cover" />
              </a>
              <span className="absolute -right-2 -top-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <ActionButton action={deleteItemImage.bind(null, img.id)} confirmMessage="¿Eliminar esta foto?" size="icon" variant="destructive" className="h-6 w-6 rounded-full">
                  <X className="h-3 w-3" />
                </ActionButton>
              </span>
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-medium">{item.title}</h4>
            <ItemStatusBadge status={item.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {item.quantity} × {formatMoney(item.unitPrice.toString(), order.currency)} = <strong className="text-foreground">{formatMoney(lineTotal, order.currency)}</strong>
          </p>
          {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
          {item.store ? <p className="text-sm text-muted-foreground">Tienda: {item.store}</p> : null}
          {item.productUrl ? (
            <a href={item.productUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
              Ver producto <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
          {item.notes ? <p className="text-sm italic text-muted-foreground">{item.notes}</p> : null}
          {item.status === "REJECTED" && item.rejectionReason ? (
            <p className="text-sm text-rose-700">Motivo del rechazo: {item.rejectionReason}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-2 border-t pt-3">
        {item.images.length < 3 && order.status !== "CANCELLED" ? <ItemImageUploader itemId={item.id} /> : <span className="text-xs text-muted-foreground">Máximo de 3 fotos alcanzado</span>}
        {canMark && item.status !== "REJECTED" ? (
          <>
            {item.status !== "PURCHASED" ? <ActionButton action={setItemStatus.bind(null, item.id, "PURCHASED")}>Marcar comprado</ActionButton> : null}
            {item.status !== "UNAVAILABLE" ? <ActionButton action={setItemStatus.bind(null, item.id, "UNAVAILABLE")} confirmMessage="¿Marcar sin stock? Dejará de sumar al total.">Sin stock</ActionButton> : null}
            {item.status === "PURCHASED" || item.status === "UNAVAILABLE" ? <ActionButton action={setItemStatus.bind(null, item.id, "APPROVED")} variant="ghost">Revertir</ActionButton> : null}
          </>
        ) : null}
        {draft ? (
          <ActionButton action={deleteItem.bind(null, item.id)} confirmMessage="¿Eliminar este producto?" variant="ghost" className="ml-auto text-destructive">
            Eliminar
          </ActionButton>
        ) : null}
      </div>

      {draft ? (
        <details className="mt-3 rounded-md border bg-background p-3">
          <summary className="cursor-pointer text-sm font-medium">Editar producto</summary>
          <div className="mt-3">
            <ActionForm action={updateItem.bind(null, item.id)}>
              <ItemFields item={{ ...item, unitPrice: item.unitPrice.toString() }} />
            </ActionForm>
          </div>
        </details>
      ) : null}
    </li>
  );
}
