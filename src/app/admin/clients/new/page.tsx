import { ActionForm } from "@/components/action-form";
import { ClientFields } from "@/components/client-fields";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/actions/clients";

export const metadata = { title: "Nuevo cliente" };

export default function NewClientPage() {
  return (
    <>
      <PageHeader title="Nuevo cliente" description="Datos de contacto, entrega y preferencias." />
      <Card className="max-w-3xl">
        <CardContent className="p-6">
          <ActionForm action={createClient} submitLabel="Crear cliente">
            <ClientFields />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
