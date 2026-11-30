import { ActionButton } from "@/components/action-button";
import { FaqList, GlossaryList } from "@/components/help/faq-list";
import { PageHeader } from "@/components/layout/page-header";
import { TourCards } from "@/components/tour/tour-cards";
import { resetTours } from "@/actions/tours";
import { ADMIN_FAQ, ORDER_FLOW_HELP } from "@/lib/help-content";

export const metadata = { title: "Ayuda" };

export default function AdminHelpPage() {
  return (
    <div className="max-w-5xl space-y-10">
      <PageHeader
        title="Centro de ayuda"
        description="Tutoriales guiados sobre la propia pantalla, el flujo de una orden y respuestas a las dudas más comunes."
        actions={<ActionButton action={resetTours} variant="outline">Volver a mostrar el aviso de bienvenida</ActionButton>}
      />

      <section className="space-y-3" aria-labelledby="t-admin">
        <h2 id="t-admin" className="text-xl font-semibold">Administración</h2>
        <p className="text-sm text-muted-foreground">Los tutoriales marcados con un aviso se inician desde su pantalla: ábrela y pulsa <strong>Ayuda → «Tutorial de esta pantalla»</strong> (botón negro abajo a la derecha).</p>
        <TourCards areas={["admin"]} />
      </section>

      <section className="space-y-3" aria-labelledby="t-bodega">
        <h2 id="t-bodega" className="text-xl font-semibold">Bodega</h2>
        <p className="text-sm text-muted-foreground">Para tu equipo de recepción (también puedes verlos tú). Cada empleado tiene estos mismos tutoriales con su botón «Ayuda».</p>
        <TourCards areas={["warehouse"]} />
      </section>

      <section className="space-y-3" aria-labelledby="flujo">
        <h2 id="flujo" className="text-xl font-semibold">El flujo de una orden</h2>
        <GlossaryList items={ORDER_FLOW_HELP} />
      </section>

      <section className="space-y-3" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-semibold">Preguntas frecuentes</h2>
        <FaqList items={ADMIN_FAQ} />
      </section>
    </div>
  );
}
