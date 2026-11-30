import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { OrderBuilder } from "@/components/orders/order-builder";
import { getSettings } from "@/services/settings.service";
import Link from "next/link";

export const metadata = { title: "Nueva orden" };

export default async function NewOrderPage(props: { searchParams: Promise<{ clientId?: string }> }) {
  const { clientId } = await props.searchParams;
  const [clients, settings] = await Promise.all([
    prisma.user.findMany({ where: { role: "CLIENT", deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getSettings(),
  ]);

  return (
    <>
      <PageHeader title="Nueva orden" description="Cliente, tarifas y productos. El total se calcula solo." />
      {clients.length === 0 ? (
        <p className="rounded-md border bg-card p-6 text-sm">
          Para crear una orden primero necesitas un cliente.{" "}
          <Link href="/admin/clients/new" className="text-primary underline">Registrar cliente</Link>
        </p>
      ) : (
        <OrderBuilder
          clients={clients}
          preselectedClientId={clientId}
          defaults={{
            currency: settings.defaultCurrency,
            feeType: settings.defaultFeeType,
            feeValue: settings.defaultFeeValue.toString(),
          }}
        />
      )}
    </>
  );
}
