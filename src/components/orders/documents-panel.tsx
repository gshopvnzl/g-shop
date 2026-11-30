import type { Document } from "@prisma/client";
import { FileText } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { FileUploader } from "@/components/file-uploader";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { addDocument, deleteDocument, toggleDocumentVisibility } from "@/actions/documents";
import { DOC_TYPE_LABEL } from "@/lib/constants";

export function DocumentsPanel({ orderId, documents }: { orderId: string; documents: Document[] }) {
  return (
    <div className="space-y-4">
      {documents.length === 0 ? <p className="text-sm text-muted-foreground">Sin documentos. Sube facturas, recibos o la guía de envío.</p> : (
        <ul className="divide-y rounded-md border">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-primary hover:underline">
                <FileText className="h-4 w-4" /> {d.name} <span className="text-xs text-muted-foreground">({DOC_TYPE_LABEL[d.type]})</span>
              </a>
              <span className="flex items-center gap-2">
                <Badge className={d.visibleToClient ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>
                  {d.visibleToClient ? "Visible al cliente" : "Solo interno"}
                </Badge>
                <ActionButton action={toggleDocumentVisibility.bind(null, d.id)} variant="ghost">Cambiar</ActionButton>
                <ActionButton action={deleteDocument.bind(null, d.id)} confirmMessage="¿Eliminar documento?" variant="ghost" className="text-destructive">Eliminar</ActionButton>
              </span>
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-md border bg-background p-3">
        <summary className="cursor-pointer text-sm font-medium">Subir documento</summary>
        <div className="mt-3">
          <ActionForm action={addDocument.bind(null, orderId)} submitLabel="Guardar documento" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tipo">
                <Select name="type" defaultValue="INVOICE">
                  {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
              <Field label="Nombre"><Input name="name" required placeholder="Factura Zara #1234" /></Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="visibleToClient" defaultChecked /> Mostrar al cliente en su portal
              </label>
              <div className="sm:col-span-2"><FileUploader name="file" label="Seleccionar archivo" /></div>
            </div>
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
