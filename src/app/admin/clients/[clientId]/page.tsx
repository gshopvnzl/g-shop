import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { ClientFields } from "@/components/client-fields";
import { ClientLogisticsPanel } from "@/components/clients/client-logistics-panel";
import { ClientPasswordCard } from "@/components/clients/client-password-dialog";
import { ClientPreferentialRatesCard } from "@/components/clients/client-preferential-rates-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/orders/status-badge";
import { archiveClient, updateClient } from "@/actions/clients";
import { parsePreferentialRates } from "@/lib/package-pricing";
import { getClientLogisticsOverview } from "@/services/client-logistics.service";
import { getActiveOrigins } from "@/services/origins.service";
import { getSettings } from "@/services/settings.service";
import { formatDate, formatMoney } from "@/lib/utils";

export default async function ClientDetailPage(props: { params: Promise<{ clientId: string }> }) {
  const { clientId } = await props.params;
  const baseProfileSelect = {
    id: true,
    clientNumber: true,
    clientCode: true,
    nationalId: true,
    whatsapp: true,
    instagram: true,
    addressLine1: true,
    addressLine2: true,
    city: true,
    state: true,
    country: true,
    postalCode: true,
    deliveryNotes: true,
    stylePreferences: true,
    sizes: true,
    internalNotes: true,
  } as const;

  const clientQuery = async () => {
    try {
      return await prisma.user.findFirst({
        where: { id: clientId, role: "CLIENT", deletedAt: null },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          name: true,
          email: true,
          phone: true,
          passwordHash: true,
          createdAt: true,
          profile: { select: { ...baseProfileSelect, preferentialRates: true } },
          clientOrders: {
            orderBy: { createdAt: "desc" },
            select: { id: true, number: true, status: true, total: true, balanceDue: true, currency: true, createdAt: true },
          },
        },
      });
    } catch {
      const row = await prisma.user.findFirst({
        where: { id: clientId, role: "CLIENT", deletedAt: null },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          name: true,
          email: true,
          phone: true,
          passwordHash: true,
          createdAt: true,
          profile: { select: baseProfileSelect },
          clientOrders: {
            orderBy: { createdAt: "desc" },
            select: { id: true, number: true, status: true, total: true, balanceDue: true, currency: true, createdAt: true },
          },
        },
      });
      return row ? { ...row, profile: row.profile ? { ...row.profile, preferentialRates: null } : null } : null;
    }
  };

  const [client, logistics, settings, activeOrigins] = await Promise.all([
    clientQuery(),
    getClientLogisticsOverview(clientId),
    getSettings(),
    getActiveOrigins(),
  ]);
  if (!client) notFound();

  const clientCode = client.profile?.clientCode ?? "—";
  const clientPhone = client.profile?.whatsapp ?? client.phone ?? null;
  const preferentialRates = parsePreferentialRates(client.profile?.preferentialRates);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/admin/clients" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Volver a Clientes
        </Link>
        <PageHeader
          title={client.name}
          description={`${client.profile?.clientCode ? `Código ${client.profile.clientCode} · ` : ""}Cliente desde ${formatDate(client.createdAt)}`}
          actions={
            <Link href={`/admin/orders/new?clientId=${client.id}`} className={buttonVariants({ variant: "outline" })}>
              <Plus className="h-4 w-4" /> Nueva orden (Shopper)
            </Link>
          }
        />
      </div>

      {/* ───── Sección principal: Resumen e Historial de Logística ───── */}
      <ClientLogisticsPanel
        clientId={client.id}
        clientName={client.name}
        clientCode={clientCode}
        clientPhone={clientPhone}
        defaultOrigin={settings.defaultPackageOrigin}
        activeOrigins={activeOrigins}
        overview={logistics}
      />

      {/* ───── Datos del perfil, acceso al portal y órdenes Personal Shopper ───── */}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Datos personales y dirección de entrega</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-2">
            <ActionForm action={updateClient.bind(null, client.id)}>
              <ClientFields client={client} />
            </ActionForm>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <ClientPreferentialRatesCard
            clientId={client.id}
            origins={activeOrigins}
            initialRates={preferentialRates}
          />

          <ClientPasswordCard
            clientId={client.id}
            email={client.email}
            hasPassword={Boolean(client.passwordHash)}
          />

          <Card>
            <CardHeader><CardTitle className="text-base">Historial de órdenes (Shopper)</CardTitle></CardHeader>
            <CardContent>
              {client.clientOrders.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">Este cliente aún no tiene órdenes de compra.</p>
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
            <CardHeader><CardTitle className="text-base">Zona delicada</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Archivar oculta al cliente de los listados. Sus paquetes, órdenes y pagos se conservan.</p>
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
    </div>
  );
}
