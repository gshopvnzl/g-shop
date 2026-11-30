import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { OriginBadge } from "@/components/bodega/origin-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import {
  createWarehouseUser,
  deleteWarehouseUser,
  resetWarehousePassword,
  toggleWarehouseUser,
  updateWarehouseUserOrigin,
} from "@/actions/users";
import { getActiveOrigins } from "@/services/origins.service";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Equipo" };

export default async function TeamPage() {
  const origins = await getActiveOrigins();

  type StaffRow = {
    id: string;
    name: string;
    email: string | null;
    isActive: boolean;
    lastLoginAt: Date | null;
    warehouseOrigin?: string | null;
  };

  let staff: StaffRow[] = [];
  try {
    staff = await prisma.user.findMany({
      where: { role: "WAREHOUSE", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true, warehouseOrigin: true },
    });
  } catch {
    staff = await prisma.user.findMany({
      where: { role: "WAREHOUSE", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true },
    });
  }

  return (
    <>
      <PageHeader
        title="Equipo de bodega"
        description="Asigna a cada empleado su bodega (Colombia, China, Estados Unidos…) para que al registrar un paquete le aparezca de inmediato su país y tarifa."
      />
      <div className="grid max-w-4xl gap-6">
        <Card>
          <CardHeader><CardTitle>Empleados</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y rounded-md border">
              {staff.length === 0 ? <li className="p-4 text-sm text-muted-foreground">Aún no hay empleados de bodega.</li> : null}
              {staff.map((u) => (
                <li key={u.id} className="space-y-3 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{u.name}</p>
                        {u.warehouseOrigin ? (
                          <OriginBadge origin={u.warehouseOrigin} origins={origins} />
                        ) : (
                          <Badge className="bg-muted text-muted-foreground">Bodega general</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {u.email} · Último acceso: {u.lastLoginAt ? formatDate(u.lastLoginAt, true) : "nunca"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={u.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>
                        {u.isActive ? "Activo" : "Desactivado"}
                      </Badge>
                      <ActionButton action={toggleWarehouseUser.bind(null, u.id)} confirmMessage={u.isActive ? "¿Desactivar el acceso de este empleado?" : undefined}>
                        {u.isActive ? "Desactivar" : "Activar"}
                      </ActionButton>
                      <ActionButton
                        action={deleteWarehouseUser.bind(null, u.id)}
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        confirmMessage={`¿Eliminar permanentemente al empleado ${u.name}? Se quitará su acceso y se liberará su correo.`}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Eliminar
                      </ActionButton>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 pt-1">
                    <details>
                      <summary className="cursor-pointer text-xs font-semibold text-brand-strong">
                        Cambiar bodega asignada
                      </summary>
                      <div className="mt-2 max-w-xs">
                        <ActionForm action={updateWarehouseUserOrigin.bind(null, u.id)} submitLabel="Guardar bodega" buttonVariant="outline">
                          <Field label="Bodega / País de este empleado">
                            <Select name="warehouseOrigin" defaultValue={u.warehouseOrigin ?? ""}>
                              <option value="">General (usa origen por defecto)</option>
                              {origins.map((o) => (
                                <option key={o.code} value={o.code}>
                                  Bodega {o.label}
                                </option>
                              ))}
                            </Select>
                          </Field>
                        </ActionForm>
                      </div>
                    </details>

                    <details>
                      <summary className="cursor-pointer text-xs text-muted-foreground">Restablecer contraseña</summary>
                      <div className="mt-2 max-w-xs">
                        <ActionForm action={resetWarehousePassword.bind(null, u.id)} submitLabel="Cambiar contraseña" buttonVariant="outline" resetOnSuccess>
                          <Field label="Nueva contraseña"><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
                        </ActionForm>
                      </div>
                    </details>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Nuevo empleado de bodega</CardTitle>
            <CardDescription>
              Si eliges por ejemplo «Bodega Colombia», cada vez que entre a registrar paquetes le saldrá preseleccionada Colombia y su tarifa por kilo en €.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={createWarehouseUser} submitLabel="Crear empleado" resetOnSuccess>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre"><Input name="firstName" required /></Field>
                <Field label="Apellido"><Input name="lastName" required /></Field>
                <Field label="Correo"><Input name="email" type="email" required /></Field>
                <Field label="Contraseña inicial" hint="Mínimo 8 caracteres."><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
                <Field
                  label="Bodega asignada"
                  hint="Determina el origen y tarifa que verá al abrir el registro de paquetes."
                  className="sm:col-span-2"
                >
                  <Select name="warehouseOrigin" defaultValue="">
                    <option value="">General (usa origen por defecto de Ajustes)</option>
                    {origins.map((o) => (
                      <option key={o.code} value={o.code}>
                        Bodega {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
