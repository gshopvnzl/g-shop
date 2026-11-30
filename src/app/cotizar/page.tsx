import Link from "next/link";
import { QuoteForm } from "@/components/portal/quote-form";
import { BrandLogo } from "@/components/brand/logo";
import { getSettings } from "@/services/settings.service";
import { getSession } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pide tu cotización" };

export default async function PublicQuotePage() {
  const settings = await getSettings();
  const session = await getSession();
  const me =
    session?.role === "CLIENT"
      ? await prisma.user.findUnique({ where: { id: session.sub }, select: { name: true, profile: { select: { clientCode: true } } } })
      : null;

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <div>
        <BrandLogo name={settings.businessName} logoUrl={settings.logoUrl} className="mb-6 h-12" />
        <h1 className="text-3xl font-semibold">Pide tu cotización</h1>
        <p className="mt-1 text-muted-foreground">Pega los enlaces de lo que quieres comprar y te respondemos por WhatsApp.</p>
      </div>
      <QuoteForm businessPhone={settings.whatsappNumber} prefill={me ? { name: me.name, clientCode: me.profile?.clientCode } : undefined} />
      {!me ? (
        <p className="text-center text-sm text-muted-foreground">
          ¿Quieres seguir tus paquetes? <Link href="/registro" className="text-primary underline">Crea tu cuenta</Link>
        </p>
      ) : null}
    </main>
  );
}
