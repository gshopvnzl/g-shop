"use client";
import { useRouter } from "next/navigation";
import { FileUploader } from "@/components/file-uploader";
import { addItemImage } from "@/actions/order-items";

export function ItemImageUploader({ itemId }: { itemId: string }) {
  const router = useRouter();
  return (
    <FileUploader
      label="Añadir foto"
      accept="image/jpeg,image/png,image/webp,image/gif"
      onUploaded={async (f) => {
        const res = await addItemImage(itemId, { url: f.url, key: f.key });
        if (!res.ok) alert(res.error);
        router.refresh();
      }}
    />
  );
}
