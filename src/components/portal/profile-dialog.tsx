"use client";
import { useState } from "react";
import { Settings, User } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Modal } from "@/components/ui/modal";
import { Field, Input } from "@/components/ui/input";
import { StateCityFields } from "@/components/auth/state-city-fields";
import { changeMyPassword, updateMyProfile } from "@/actions/client-portal";
import { cn } from "@/lib/utils";

export type ProfileData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  city: string;
  nationalId: string;
  clientCode: string;
};

/** Botones «Perfil y Datos» y ⚙ + el modal para editar los datos personales, la dirección y la contraseña. */
export function ProfileDialog({ data }: { data: ProfileData }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"profile" | "security">("profile");
  const show = (t: "profile" | "security") => { setTab(t); setOpen(true); };

  return (
    <>
      <button type="button" data-tour="c-profile" onClick={() => show("profile")} className="inline-flex h-11 items-center gap-2 rounded-full border bg-card/80 px-5 text-sm font-semibold uppercase tracking-wide shadow-sm hover:bg-card">
        <User className="h-4 w-4" /> Perfil y datos
      </button>
      <button type="button" data-tour="c-settings" onClick={() => show("security")} aria-label="Ajustes de cuenta y contraseña" className="inline-flex h-11 w-11 items-center justify-center rounded-full border bg-card/80 shadow-sm hover:bg-card">
        <Settings className="h-4 w-4" />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Perfil y datos" description="Actualiza tu información personal y tu dirección de entrega.">
        <div role="tablist" className="mb-5 flex gap-1 rounded-lg bg-muted p-1 text-sm">
          {([["profile", "Mis datos"], ["security", "Contraseña"]] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={cn("flex-1 rounded-md px-3 py-1.5 font-medium", tab === k ? "bg-card shadow-sm" : "text-muted-foreground")}>
              {label}
            </button>
          ))}
        </div>

        {tab === "profile" ? (
          <ActionForm action={updateMyProfile} submitLabel="Guardar cambios" onSuccess={() => setOpen(false)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-muted px-3 py-2 text-sm sm:col-span-2">
                Código de cliente: <strong className="font-mono">{data.clientCode}</strong> · Cédula: <strong>{data.nationalId || "—"}</strong>
                <span className="block text-xs text-muted-foreground">Estos dos datos no se pueden editar desde aquí. Si hay un error, escríbenos.</span>
              </div>
              <Field label="Nombre"><Input name="firstName" defaultValue={data.firstName} required autoComplete="given-name" /></Field>
              <Field label="Apellido"><Input name="lastName" defaultValue={data.lastName} required autoComplete="family-name" /></Field>
              <Field label="Correo electrónico"><Input name="email" type="email" defaultValue={data.email} required autoComplete="email" /></Field>
              <Field label="Teléfono" hint="Con código de área."><Input name="phone" type="tel" inputMode="tel" defaultValue={data.phone} required pattern="[0-9+\s\-()]{10,20}" title="Entre 10 y 15 dígitos" /></Field>
              <StateCityFields defaultState={data.state} defaultCity={data.city} />
              <Field label="Dirección exacta de entrega" className="sm:col-span-2"><Input name="address" defaultValue={data.address} required minLength={8} autoComplete="street-address" /></Field>
              <Field label="Contraseña actual" className="sm:col-span-2" hint="Solo si cambias el correo electrónico.">
                <Input name="currentPassword" type="password" autoComplete="current-password" />
              </Field>
            </div>
          </ActionForm>
        ) : (
          <ActionForm action={changeMyPassword} submitLabel="Cambiar contraseña" resetOnSuccess>
            <div className="grid gap-3">
              <Field label="Contraseña actual"><Input name="currentPassword" type="password" autoComplete="current-password" required /></Field>
              <Field label="Nueva contraseña" hint="Mínimo 8 caracteres."><Input name="newPassword" type="password" autoComplete="new-password" required minLength={8} /></Field>
              <Field label="Repite la nueva contraseña"><Input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} /></Field>
            </div>
          </ActionForm>
        )}
      </Modal>
    </>
  );
}
