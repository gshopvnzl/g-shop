import { prisma } from "@/lib/prisma";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { createWarehouseUser, resetWarehousePassword, toggleWarehouseUser } from "@/actions/users";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Equipo" };

export default async function TeamPage() {
  const staff = await prisma.user.findMany({
    where: { role: "WAREHOUSE", deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true },
  });
  return (
    <>
      <PageHeader title="Equipo de bodega" description="Los empleados solo acceden a /bodega: buscar clientes y registrar o actualizar paquetes." />
      <div className="grid max-w-4xl gap-6">
        <Card>
          <CardHeader><CardTitle>Empleados</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y rounded-md border">
              {staff.length === 0 ? <li className="p-4 text-sm text-muted-foreground">Aún no hay empleados de bodega.</li> : null}
              {staff.map((u) => (
                <li key={u.id} className="space-y-3 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email} · Último acceso: {u.lastLoginAt ? formatDate(u.lastLoginAt, true) : "nunca"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={u.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>{u.isActive ? "Activo" : "Desactivado"}</Badge>
                      <ActionButton action={toggleWarehouseUser.bind(null, u.id)} confirmMessage={u.isActive ? "¿Desactivar el acceso de este empleado?" : undefined}>
                        {u.isActive ? "Desactivar" : "Activar"}
                      </ActionButton>
                    </div>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground">Restablecer contraseña</summary>
                    <div className="mt-2 max-w-xs">
                      <ActionForm action={resetWarehousePassword.bind(null, u.id)} submitLabel="Cambiar contraseña" buttonVariant="outline" resetOnSuccess>
                        <Field label="Nueva contraseña"><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Nuevo empleado de bodega</CardTitle>
            <CardDescription>Se crea con el rol WAREHOUSE. La sesión de bodega dura 12 horas.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={createWarehouseUser} submitLabel="Crear empleado" resetOnSuccess>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre"><Input name="firstName" required /></Field>
                <Field label="Apellido"><Input name="lastName" required /></Field>
                <Field label="Correo"><Input name="email" type="email" required /></Field>
                <Field label="Contraseña inicial" hint="Mínimo 8 caracteres."><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
