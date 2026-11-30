import { prisma } from "@/lib/prisma";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { LogoSettingsCard } from "@/components/brand/logo-settings-card";
import { EmailSettingsCard } from "@/components/settings/email-settings-card";
import { WarehouseTariffCard } from "@/components/settings/warehouse-tariff-card";
import { getEmailConfigStatus } from "@/lib/email";
import { getSettings } from "@/services/settings.service";
import { getAllOrigins } from "@/services/origins.service";
import {
  createPaymentAccount,
  createShippingOrigin,
  createWarehouseAddress,
  deletePaymentAccount,
  deleteShippingOrigin,
  deleteWarehouseAddress,
  saveTemplate,
  togglePaymentAccount,
  toggleShippingOrigin,
  toggleWarehouseAddress,
  updateSettings,
  updateShippingOrigin,
  updateWarehouseAddress,
} from "@/actions/settings";
import { WarehouseFields } from "@/components/orders/warehouse-fields";
import { CURRENCIES, DEFAULT_TEMPLATES, ORIGIN_COLOR_STYLES, PAYMENT_METHODS, PAYMENT_METHOD_LABEL, STATUS_LABEL, STATUS_ORDER, type OriginColorKey } from "@/lib/constants";
import { RATE_CURRENCIES, RATE_UNITS, computePackageQuote, currencySign, defaultUnitForOrigin, unitShortLabel } from "@/lib/package-pricing";

export const metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const [settings, accounts, templates, warehouses, origins] = await Promise.all([
    getSettings(),
    prisma.paymentAccount.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.messageTemplate.findMany(),
    prisma.warehouseAddress.findMany({ orderBy: { sortOrder: "asc" } }),
    getAllOrigins(),
  ]);
  const activeOrigins = origins.filter((o) => o.isActive);
  const tplByStatus = new Map(templates.map((t) => [t.status, t.body]));
  const emailStatus = getEmailConfigStatus();

  return (
    <>
      <PageHeader title="Ajustes" description="Logo, valores por defecto, cuentas para cobrar y mensajes de WhatsApp." />
      <div className="grid max-w-5xl gap-6">
        <LogoSettingsCard
          businessName={settings.businessName}
          logoUrl={settings.logoUrl}
          logoDarkUrl={settings.logoDarkUrl}
        />

        <EmailSettingsCard status={emailStatus} defaultEmail={emailStatus.sender ?? ""} />

        <WarehouseTariffCard origins={origins} />

        <Card data-tour="set-business">
          <CardHeader><CardTitle>Datos del negocio y órdenes de compra</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={updateSettings}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nombre del negocio (opcional)" hint="Si lo dejas vacío, en el menú se mostrará solo el logo."><Input name="businessName" defaultValue={settings.businessName} placeholder="Ej: Go Shop" /></Field>
                <Field label="WhatsApp del negocio" hint="Solo dígitos con código de país. Lo usan los botones «Cotizar por WhatsApp»."><Input name="whatsappNumber" defaultValue={settings.whatsappNumber ?? ""} /></Field>
                <Field label="Lema (barra superior del portal)" className="sm:col-span-2"><Input name="tagline" defaultValue={settings.tagline ?? ""} placeholder="Agente de Compras" /></Field>
                <Field label="Teléfono de soporte visible" hint="Si lo dejas vacío se muestra el WhatsApp."><Input name="supportPhone" defaultValue={settings.supportPhone ?? ""} placeholder="0412-8890835" /></Field>
                <Field label="Origen por defecto al registrar paquetes" hint="Se preselecciona en el formulario de bodega/admin (puedes cambiarlo en cada paquete).">
                  <Select name="defaultPackageOrigin" defaultValue={settings.defaultPackageOrigin}>
                    {activeOrigins.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
                  </Select>
                </Field>
                <Field label="Prefijo base / Venezuela" hint="Para clientes de Venezuela o sin prefijo por país (ej. GS → GS-1042, GSV → GSV-1042)."><Input name="clientCodePrefix" required defaultValue={settings.clientCodePrefix} maxLength={12} className="font-mono uppercase" /></Field>
                <Field label="Moneda por defecto"><Select name="defaultCurrency" defaultValue={settings.defaultCurrency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Comisión de compra (órdenes Personal Shopper)">
                  <div className="flex gap-2">
                    <Select name="defaultFeeType" defaultValue={settings.defaultFeeType} className="w-44 shrink-0">
                      <option value="PERCENT">Porcentaje</option>
                      <option value="FIXED">Monto fijo</option>
                    </Select>
                    <Input name="defaultFeeValue" inputMode="decimal" defaultValue={settings.defaultFeeValue.toString()} aria-label="Valor de la tarifa" />
                  </div>
                </Field>
                <Field label="Anticipo requerido para aprobar (%)" hint="100 = pago completo antes de pasar a Aprobado. 0 = sin anticipo."><Input name="depositPercent" inputMode="decimal" defaultValue={settings.depositPercent.toString()} /></Field>
                <Field label="Vigencia de la cotización (días)"><Input name="quoteValidDays" type="number" min={1} max={90} defaultValue={settings.quoteValidDays} /></Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>

        <Card data-tour="set-origins">
          <CardHeader>
            <CardTitle>Tarifas generales y Prefijos por Bodega / País</CardTitle>
            <CardDescription>
              Define la tarifa general para todos los clientes según la bodega: <strong>Colombia por Kilo (€ → $)</strong>, <strong>China por CBM ($)</strong> y <strong>Estados Unidos por Pie Cúbico ft³ ($)</strong>. Al registrar un paquete en esa bodega saldrá la tarifa automáticamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <ul className="divide-y rounded-xl border">
              {origins.map((o) => {
                const style = ORIGIN_COLOR_STYLES[o.color as OriginColorKey]?.cls ?? ORIGIN_COLOR_STYLES.slate.cls;
                const rc = o.rateCurrency ?? (o.code === "COLOMBIA" ? "EUR" : "USD");
                const ru = o.rateUnit ?? defaultUnitForOrigin(o.code);
                const uLabel = unitShortLabel(ru);
                const sign = currencySign(rc);
                const oneUnitQuote = o.ratePerKg
                  ? computePackageQuote({
                      rateUnit: ru,
                      weightKg: "1",
                      volumeAmount: "1",
                      ratePerKg: o.ratePerKg,
                      rateCurrency: rc,
                      exchangeToUsd: o.usdExchangeRate,
                      originCode: o.code,
                    })
                  : null;
                return (
                  <li key={o.id} className="space-y-3 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={style}>Bodega: {o.shortLabel}</Badge>
                          <span className="font-medium">{o.label}</span>
                          <span className="font-mono text-xs text-muted-foreground">({o.code})</span>
                          {o.clientPrefix ? (
                            <span className="rounded-md border border-brand/40 bg-accent/70 px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                              Prefijo: {o.clientPrefix}
                            </span>
                          ) : (
                            <span className="rounded-md border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                              Prefijo base ({settings.clientCodePrefix})
                            </span>
                          )}
                          {oneUnitQuote ? (
                            <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-900">
                              Tarifa general: {sign}{oneUnitQuote.ratePerUnit}/{uLabel}
                            </span>
                          ) : (
                            <span className="rounded-md border border-dashed px-2 py-0.5 text-xs text-muted-foreground">
                              Sin tarifa general ({uLabel})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">Texto en bodega: «{o.receivedText}»</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={o.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>
                          {o.isActive ? "Activo" : "Oculto"}
                        </Badge>
                        <ActionButton action={toggleShippingOrigin.bind(null, o.id)}>{o.isActive ? "Ocultar" : "Activar"}</ActionButton>
                        <ActionButton action={deleteShippingOrigin.bind(null, o.id)} confirmMessage={`¿Eliminar el origen «${o.label}»?`} variant="ghost" className="text-destructive">
                          Eliminar
                        </ActionButton>
                      </div>
                    </div>

                    <details className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                      <summary className="cursor-pointer text-xs font-semibold text-brand-strong">
                        Configurar tarifa general ({sign}/{uLabel}), unidad y prefijo de {o.label}
                      </summary>
                      <div className="mt-3">
                        <ActionForm action={updateShippingOrigin.bind(null, o.id)} submitLabel="Guardar tarifa y bodega">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <Field label="Unidad de cobro" hint="Colombia: kg · China: CBM · USA: ft³">
                              <Select name="rateUnit" defaultValue={ru}>
                                {RATE_UNITS.map((u) => (
                                  <option key={u.code} value={u.code}>{u.label}</option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Moneda" hint="Colombia en € y demás en $.">
                              <Select name="rateCurrency" defaultValue={rc}>
                                {RATE_CURRENCIES.map((c) => (
                                  <option key={c.code} value={c.code}>{c.label}</option>
                                ))}
                              </Select>
                            </Field>
                            <Field label={`Tarifa general (${sign}/${uLabel})`} hint="Aplica a todos los clientes.">
                              <Input
                                name="ratePerKg"
                                inputMode="decimal"
                                defaultValue={o.ratePerKg ?? ""}
                                placeholder={rc === "EUR" ? "12.00" : ru === "CBM" ? "450.00" : "22.00"}
                                className="font-mono"
                              />
                            </Field>
                            <Field label="Tasa a dólares (1 € = $)" hint="Solo aplica cuando es €.">
                              <Input
                                name="usdExchangeRate"
                                inputMode="decimal"
                                defaultValue={o.usdExchangeRate ?? (rc === "EUR" ? "1.08" : "1")}
                                placeholder="1.08"
                                className="font-mono"
                              />
                            </Field>
                            <Field label="Prefijo de cliente" hint="Ej: GSC, GS-CO, GSU, GSCH.">
                              <Input name="clientPrefix" defaultValue={o.clientPrefix ?? ""} placeholder={`Ej: ${settings.clientCodePrefix}-${o.code.slice(0, 2)}`} maxLength={12} className="font-mono uppercase" />
                            </Field>
                            <Field label="Nombre del país">
                              <Input name="label" required defaultValue={o.label} maxLength={50} />
                            </Field>
                            <Field label="Etiqueta corta">
                              <Input name="shortLabel" defaultValue={o.shortLabel} maxLength={30} />
                            </Field>
                            <Field label="Color del badge">
                              <Select name="color" defaultValue={o.color}>
                                {Object.entries(ORIGIN_COLOR_STYLES).map(([k, v]) => (
                                  <option key={k} value={k}>{v.label}</option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Texto al llegar a bodega" className="sm:col-span-2 lg:col-span-4">
                              <Input name="receivedText" defaultValue={o.receivedText} maxLength={80} />
                            </Field>
                          </div>
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>

            <details className="rounded-xl border bg-background p-4">
              <summary className="cursor-pointer text-sm font-semibold text-foreground">Añadir nueva bodega / país de origen</summary>
              <div className="mt-4">
                <ActionForm action={createShippingOrigin} submitLabel="Añadir bodega" resetOnSuccess>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Nombre del país" hint="Ej: Panamá, España">
                      <Input name="label" required placeholder="Ej: Panamá" maxLength={50} />
                    </Field>
                    <Field label="Prefijo de cliente" hint="Ej: GSP, GS-PA.">
                      <Input name="clientPrefix" placeholder="Ej: GS-PA" maxLength={12} className="font-mono uppercase" />
                    </Field>
                    <Field label="Unidad de cobro">
                      <Select name="rateUnit" defaultValue="KG">
                        {RATE_UNITS.map((u) => (
                          <option key={u.code} value={u.code}>{u.label}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Moneda">
                      <Select name="rateCurrency" defaultValue="USD">
                        {RATE_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>{c.label}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Tarifa general ($ o €)">
                      <Input name="ratePerKg" inputMode="decimal" placeholder="15.00" className="font-mono" />
                    </Field>
                    <Field label="Tasa a dólares (si es €)">
                      <Input name="usdExchangeRate" inputMode="decimal" defaultValue="1" placeholder="1.08" className="font-mono" />
                    </Field>
                    <Field label="Etiqueta corta (opcional)">
                      <Input name="shortLabel" placeholder="Ej: Panamá" maxLength={30} />
                    </Field>
                    <Field label="Color del badge">
                      <Select name="color" defaultValue="emerald">
                        {Object.entries(ORIGIN_COLOR_STYLES).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Texto al llegar a bodega (opcional)" className="sm:col-span-2 lg:col-span-4">
                      <Input name="receivedText" placeholder="Ej: En bodega / Panamá" maxLength={80} />
                    </Field>
                  </div>
                </ActionForm>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card data-tour="set-warehouses">
          <CardHeader>
            <CardTitle>Direcciones de los almacenes</CardTitle>
            <CardDescription>
              Lo que el cliente ve en «Datos de envío»: la dirección de cada almacén (China, EE.UU.…) con su Código de Cliente ya incluido. Las etiquetas de envío no se generan en la app: el cliente las solicita por WhatsApp desde esa misma sección.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <ul className="space-y-3">
              {warehouses.length === 0 ? <li className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Aún no hay almacenes. Añade el de China y/o EE.UU.</li> : null}
              {warehouses.map((w) => (
                <li key={w.id} className="rounded-md border p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-medium">{w.label}{w.country ? <span className="font-normal text-muted-foreground"> · {w.country}</span> : null}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={w.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>{w.isActive ? "Visible" : "Oculto"}</Badge>
                      <ActionButton action={toggleWarehouseAddress.bind(null, w.id)}>{w.isActive ? "Ocultar" : "Mostrar"}</ActionButton>
                      <ActionButton action={deleteWarehouseAddress.bind(null, w.id)} confirmMessage="¿Eliminar este almacén?" variant="ghost" className="text-destructive">Eliminar</ActionButton>
                    </div>
                  </div>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-medium text-brand-strong">Editar dirección</summary>
                    <div className="mt-4">
                      <ActionForm action={updateWarehouseAddress.bind(null, w.id)}><WarehouseFields w={w} /></ActionForm>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            <details className="rounded-md border bg-background p-4">
              <summary className="cursor-pointer text-sm font-medium">Añadir almacén</summary>
              <div className="mt-4">
                <ActionForm action={createWarehouseAddress} submitLabel="Añadir almacén" resetOnSuccess><WarehouseFields /></ActionForm>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card data-tour="set-payments">
          <CardHeader>
            <CardTitle>Cuentas para recibir pagos</CardTitle>
            <CardDescription>Se muestran al cliente en su portal cuando tiene saldo por pagar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <ul className="divide-y rounded-md border">
              {accounts.length === 0 ? <li className="p-4 text-sm text-muted-foreground">Sin cuentas. Añade Zelle, Binance Pay, PayPal o una cuenta bancaria.</li> : null}
              {accounts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-medium">{a.label} <span className="font-normal text-muted-foreground">· {PAYMENT_METHOD_LABEL[a.method]} · {a.currency}</span></p>
                    <dl className="mt-1 text-muted-foreground">
                      {Object.entries(a.details as Record<string, string>).map(([k, v]) => <div key={k}>{k}: {v}</div>)}
                    </dl>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={a.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground"}>{a.isActive ? "Activa" : "Oculta"}</Badge>
                    <ActionButton action={togglePaymentAccount.bind(null, a.id)}>{a.isActive ? "Ocultar" : "Activar"}</ActionButton>
                    <ActionButton action={deletePaymentAccount.bind(null, a.id)} confirmMessage="¿Eliminar esta cuenta?" variant="ghost" className="text-destructive">Eliminar</ActionButton>
                  </div>
                </li>
              ))}
            </ul>
            <details className="rounded-md border bg-background p-4">
              <summary className="cursor-pointer text-sm font-medium">Añadir cuenta</summary>
              <div className="mt-4">
                <ActionForm action={createPaymentAccount} submitLabel="Añadir cuenta" resetOnSuccess>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Método"><Select name="method" defaultValue="ZELLE">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}</Select></Field>
                    <Field label="Moneda"><Select name="currency" defaultValue="USD">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                    <Field label="Etiqueta" className="sm:col-span-2"><Input name="label" required placeholder="Zelle principal" /></Field>
                    <Field label="Datos (una línea por dato: «Clave: valor»)" className="sm:col-span-2">
                      <Textarea name="details" required placeholder={"Correo: pagos@miempresa.com\nTitular: María Pérez"} />
                    </Field>
                    <Field label="Instrucciones (opcional)" className="sm:col-span-2"><Textarea name="instructions" /></Field>
                  </div>
                </ActionForm>
              </div>
            </details>
          </CardContent>
        </Card>

        <Card data-tour="set-templates">
          <CardHeader>
            <CardTitle>Mensajes de WhatsApp por estado</CardTitle>
            <CardDescription>Variables: {"{nombre}"}, {"{numero}"}, {"{estado}"}, {"{link}"}. El mensaje debe incluir {"{link}"}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {STATUS_ORDER.map((s) => (
              <ActionForm key={s} action={saveTemplate} submitLabel="Guardar" buttonVariant="outline" className="space-y-2 rounded-md border p-3">
                <input type="hidden" name="status" value={s} />
                <Field label={STATUS_LABEL[s]}>
                  <Textarea name="body" defaultValue={tplByStatus.get(s) ?? DEFAULT_TEMPLATES[s]} className="min-h-[60px]" />
                </Field>
              </ActionForm>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
