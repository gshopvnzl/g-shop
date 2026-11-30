import Link from "next/link";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { FaqList, GlossaryList } from "@/components/help/faq-list";
import { TourCards } from "@/components/tour/tour-cards";
import { resetTours } from "@/actions/tours";
import { CLIENT_FAQ, CLIENT_STATUS_HELP } from "@/lib/help-content";
import { buildWaLink } from "@/lib/whatsapp";
import { getSettings } from "@/services/settings.service";

export const metadata = { title: "Ayuda" };

export default async function ClientHelpPage() {
  const settings = await getSettings();
  const wa = settings.whatsappNumber ? buildWaLink(settings.whatsappNumber, "Hola, necesito ayuda con mi panel") : null;
  return (
    <>
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Volver a mi panel</Link>

      <header className="space-y-1">
        <h1 className="text-3xl font-semibold">Centro de ayuda</h1>
        <p className="text-muted-foreground">Aprende a usar tu panel paso a paso. Los tutoriales te guían sobre la propia pantalla, resaltando cada botón.</p>
      </header>

      <section className="space-y-3" aria-labelledby="tutoriales">
        <h2 id="tutoriales" className="text-xl font-semibold">Tutoriales guiados</h2>
        <TourCards areas={["client"]} />
      </section>

      <section className="space-y-3" aria-labelledby="estados">
        <h2 id="estados" className="text-xl font-semibold">Los estados de tus paquetes</h2>
        <GlossaryList items={CLIENT_STATUS_HELP} />
      </section>

      <section className="space-y-3" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-semibold">Preguntas frecuentes</h2>
        <FaqList items={CLIENT_FAQ} />
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-accent/50 p-5">
        <div>
          <p className="font-display text-lg font-bold">¿No encuentras lo que buscas?</p>
          <p className="text-sm text-muted-foreground">Escríbenos y te ayudamos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-bold text-brand-foreground hover:brightness-105">
              <MessageCircle className="h-4 w-4" /> Escribir por WhatsApp
            </a>
          ) : null}
          <ActionButton action={resetTours} variant="outline">Volver a mostrar el aviso de bienvenida</ActionButton>
        </div>
      </section>
    </>
  );
}
