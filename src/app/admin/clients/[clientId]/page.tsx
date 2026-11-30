import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { ClientFields } from "@/components/client-fields";
import { ClientPasswordCard } from "@/components/clients/client-password-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/orders/status-badge";
import { archiveClient, updateClient } from "@/actions/clients";
import { formatDate, formatMoney } from "@/lib/utils";

export default async function ClientDetailPage(props: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await props.params;
  const client = await prisma.user.findFirst({
    where: { id: clientId, role: "CLIENT", deletedAt: null },
    include: {
      profile: true,
      clientOrders: { orderBy: { createdAt: "desc" }, select: { id: true, number: true, status: true, total: true, balanceDue: true, currency: true, createdAt: true } },
    },
  });
  if (!client) notFound();

  return (
    <>
      <PageHeader
        title={client.name}
        description={`${client.profile?.clientCode ? `Código ${client.profile.clientCode} · ` : ""}Cliente desde ${formatDate(client.createdAt)}`}
        actions={
          <Link href={`/admin/orders/new?clientId=${client.id}`} className={buttonVariants()}>
            <Plus className="h-4 w-4" /> Nueva orden
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardContent className="p-6">
            <ActionForm action={updateClient.bind(null, client.id)}>
              <ClientFields client={client} />
            </ActionForm>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <ClientPasswordCard
            clientId={client.id}
            email={client.email}
            hasPassword={Boolean(client.passwordHash)}
          />

          <Card>
            <CardHeader><CardTitle>Historial de órdenes</CardTitle></CardHeader>
            <CardContent>
              {client.clientOrders.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Este cliente aún no tiene órdenes.</p>
              ) : (
                <ul className="divide-y">
                  {client.clientOrders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-2 py-3 hover:bg-muted/40">
                        <span>
                          <span className="font-medium">#{o.number}</span>
                          <span className="block text-xs text-muted-foreground">{formatDate(o.createdAt)} · {formatMoney(o.total.toString(), o.currency)}</span>
                        </span>
                        <StatusBadge status={o.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Zona delicada</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Archivar oculta al cliente de los listados. Sus órdenes y pagos se conservan.</p>
              <ActionButton
                action={archiveClient.bind(null, client.id)}
                confirmMessage={`¿Archivar a ${client.name}?`}
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/5"
              >
                Archivar cliente
              </ActionButton>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
