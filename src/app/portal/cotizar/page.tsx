import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRolePage } from "@/lib/dal";
import { CLIENT_ROLES } from "@/lib/roles";
import { QuoteForm } from "@/components/portal/quote-form";
import { getSettings } from "@/services/settings.service";

export const metadata = { title: "Cotizar" };

export default async function PortalQuotePage() {
  const me = await requireRolePage(CLIENT_ROLES);
  const [settings, profile] = await Promise.all([
    getSettings(),
    prisma.clientProfile.findUnique({ where: { userId: me.id }, select: { clientCode: true } }),
  ]);
  return (
    <>
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Volver a mi panel</Link>
      <div>
        <h1 className="text-2xl font-semibold">Pide tu cotización</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pega los enlaces de lo que quieres comprar y te respondemos por WhatsApp.</p>
      </div>
      <QuoteForm businessPhone={settings.whatsappNumber} prefill={{ name: me.name, clientCode: profile?.clientCode }} />
    </>
  );
}
