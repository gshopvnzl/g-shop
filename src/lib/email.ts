import nodemailer, { type Transporter } from "nodemailer";
import { buildWaLink } from "@/lib/whatsapp";

// Servicio de correos automáticos:
// 1. Si GMAIL_USER y GMAIL_APP_PASSWORD están configurados, envía directo vía Gmail SMTP (gratis, sin dominio).
// 2. Si no, y RESEND_API_KEY está configurado, usa Resend HTTP API.
// 3. Si ninguno está configurado, se omite limpiamente sin bloquear ninguna operación.

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function appBaseUrl(): string {
  const configured = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && !/tu-dominio|example\.com/i.test(configured)) return configured.replace(/\/$/, "");
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim();
  if (vercelHost) return `https://${vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  return "https://g-shopvnzl.vercel.app";
}

export function getEmailConfigStatus(): {
  configured: boolean;
  provider: "GMAIL" | "RESEND" | "NONE";
  sender: string | null;
} {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  if (gmailUser && gmailPass) {
    return { configured: true, provider: "GMAIL", sender: gmailUser };
  }
  if (process.env.RESEND_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "RESEND",
      sender: process.env.EMAIL_FROM?.trim() || "onboarding@resend.dev",
    };
  }
  return { configured: false, provider: "NONE", sender: null };
}

export function isEmailConfigured(): boolean {
  return getEmailConfigStatus().configured;
}

let cachedGmailTransport: Transporter | null = null;
let cachedGmailKey = "";

function getGmailTransport() {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  if (!user || !pass) return null;
  const key = `${user}:${pass}`;
  if (cachedGmailTransport && cachedGmailKey === key) return { transporter: cachedGmailTransport, user };
  cachedGmailTransport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: { user, pass },
  });
  cachedGmailKey = key;
  return { transporter: cachedGmailTransport, user };
}

async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  brandName?: string;
}): Promise<{ sent: true; provider: "GMAIL" | "RESEND" } | { sent: false; error: string }> {
  const to = input.to.trim();
  if (!to || !to.includes("@")) return { sent: false, error: "Correo destinatario no válido." };

  // Prioridad 1: Gmail SMTP (no requiere dominio propio; usa siempre GMAIL_USER como remitente real)
  const gmail = getGmailTransport();
  if (gmail) {
    const cleanBrand = (input.brandName || "Go Shop").replace(/["<>]/g, "").trim() || "Go Shop";
    const from = `"${cleanBrand}" <${gmail.user}>`;
    try {
      await gmail.transporter.sendMail({
        from,
        replyTo: gmail.user,
        to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      return { sent: true, provider: "GMAIL" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[email:gmail]", msg);
      return { sent: false, error: `Error de Gmail: ${msg}` };
    }
  }

  // Prioridad 2: Resend HTTP API (requiere dominio verificado para enviar a clientes)
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      sent: false,
      error: "No hay servicio de correo configurado (faltan GMAIL_USER y GMAIL_APP_PASSWORD en las variables de entorno).",
    };
  }
  const from = process.env.EMAIL_FROM?.trim() || "Notificaciones <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[email:resend]", res.status, body);
      return { sent: false, error: `Error de Resend (${res.status}): ${body}` };
    }
    return { sent: true, provider: "RESEND" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[email:resend]", msg);
    return { sent: false, error: `Error de conexión con Resend: ${msg}` };
  }
}

export async function sendTestEmail(to: string, businessName: string) {
  const name = businessName || "Go Shop";
  const brand = escapeHtml(name);
  const portalLink = `${appBaseUrl()}/portal`;
  return sendEmail({
    to,
    brandName: name,
    subject: `Correo de prueba - ${name}`,
    text: `Hola,\n\nEste es un correo de prueba de ${name}. Tus avisos automaticos ya estan funcionando.\n\nAbrir portal: ${portalLink}`,
    html: `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827;">
        <p style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 8px;">${brand}</p>
        <h1 style="font-size:20px;margin:0 0 12px;">Tus correos automáticos ya funcionan</h1>
        <p style="font-size:14px;line-height:1.6;margin:0 0 14px;">
          Este es un correo de prueba enviado desde tu panel de administración. A partir de ahora, tus clientes recibirán avisos cuando sus paquetes cambien de estado o se apruebe su pago.
        </p>
        <p style="margin:20px 0 0;">
          <a href="${escapeHtml(portalLink)}" style="display:inline-block;padding:12px 20px;background:#10b981;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Abrir portal</a>
        </p>
      </div>`,
  });
}

export async function sendPackageStatusEmail(input: {
  to?: string | null;
  clientName: string;
  businessName: string;
  trackingCode: string;
  last4: string;
  statusLabel: string;
  originLabel: string;
  amountFormatted?: string | null;
  photoUrl?: string | null;
  isReadyForPickup?: boolean;
}) {
  if (!input.to) return;
  const brand = escapeHtml(input.businessName || "Go Shop");
  const firstName = escapeHtml(input.clientName.split(" ")[0] || "Cliente");
  const tracking = escapeHtml(input.trackingCode);
  const last4 = escapeHtml(input.last4);
  const status = escapeHtml(input.statusLabel);
  const origin = escapeHtml(input.originLabel);
  const portalLink = `${appBaseUrl()}/portal`;

  const brandName = input.businessName || "Go Shop";
  const subject = input.isReadyForPickup
    ? `Tu envío ${input.last4} llegó a destino - ${brandName}`
    : `Estado de tu envío ${input.last4} - ${brandName}`;

  const text = [
    `Hola ${input.clientName.split(" ")[0] || "Cliente"},`,
    "",
    `Te escribimos para informarte que tu envío con guía ${input.trackingCode} (Últ. 4: ${input.last4}) desde ${input.originLabel} ahora se encuentra en estado: ${input.statusLabel}.`,
    ...(input.amountFormatted ? [`Monto estimado: ${input.amountFormatted}`] : []),
    "",
    `Puedes revisar los detalles en tu portal: ${portalLink}`,
    "",
    `Si tienes alguna consulta, puedes responder directamente a este correo.`,
    `Saludos,`,
    brandName,
  ].join("\n");

  const amountRow = input.amountFormatted
    ? `<p style="margin:12px 0;padding:10px 14px;background:#f8fafc;border-left:3px solid #10b981;color:#111827;font-size:14px;"><strong>Monto:</strong> ${escapeHtml(input.amountFormatted)}</p>`
    : "";

  const photoBlock =
    input.photoUrl && /^https:\/\//i.test(input.photoUrl)
      ? `<div style="margin:14px 0;"><img src="${escapeHtml(input.photoUrl)}" alt="Foto paquete ${last4}" style="max-width:200px;border-radius:8px;border:1px solid #e5e7eb;" /></div>`
      : "";

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1f2937;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 12px;">Hola ${firstName},</p>
    <p style="margin:0 0 12px;">
      Te informamos que tu envío con guía <strong>${tracking}</strong> (Últ. 4: <strong>${last4}</strong>) desde <strong>${origin}</strong> cambió al estado: <strong>${status}</strong>.
    </p>
    ${amountRow}
    ${photoBlock}
    <p style="margin:16px 0;">
      <a href="${escapeHtml(portalLink)}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Ver detalles en el portal</a>
    </p>
    <p style="margin:18px 0 0;font-size:13px;color:#6b7280;">
      Si tienes alguna duda, responde directamente a este correo.<br/>
      Saludos,<br/>
      <strong>${brand}</strong>
    </p>
  </div>`;

  return sendEmail({ to: input.to, subject, text, html, brandName: input.businessName });
}

export async function sendPackagePaymentApprovedEmail(input: {
  to?: string | null;
  clientName: string;
  businessName: string;
  trackingCode: string;
  last4: string;
  amountFormatted?: string | null;
}) {
  if (!input.to) return;
  const brandName = input.businessName || "Go Shop";
  const brand = escapeHtml(brandName);
  const firstName = escapeHtml(input.clientName.split(" ")[0] || "Cliente");
  const tracking = escapeHtml(input.trackingCode);
  const last4 = escapeHtml(input.last4);
  const portalLink = `${appBaseUrl()}/portal`;

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1f2937;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 12px;">Hola ${firstName},</p>
    <p style="margin:0 0 12px;">
      Te confirmamos que recibimos y verificamos tu comprobante para el envío <strong>${tracking}</strong> (Últ. 4: <strong>${last4}</strong>)${input.amountFormatted ? ` por <strong>${escapeHtml(input.amountFormatted)}</strong>` : ""}. Ya quedó registrado como <strong>Pagado</strong>.
    </p>
    <p style="margin:16px 0;">
      <a href="${escapeHtml(portalLink)}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Ir a mi portal</a>
    </p>
    <p style="margin:18px 0 0;font-size:13px;color:#6b7280;">
      Gracias por tu confianza. Puedes responder a este correo si necesitas ayuda.<br/>
      Saludos,<br/>
      <strong>${brand}</strong>
    </p>
  </div>`;

  const text = [
    `Hola ${input.clientName.split(" ")[0] || "Cliente"},`,
    "",
    `Confirmamos que recibimos tu comprobante para el envio ${input.trackingCode} (Ult. 4: ${input.last4})${input.amountFormatted ? ` por ${input.amountFormatted}` : ""}. Quedo registrado como Pagado.`,
    "",
    `Ir a mi portal: ${portalLink}`,
    "",
    `Saludos,`,
    brandName,
  ].join("\n");

  return sendEmail({
    to: input.to,
    brandName,
    subject: `Recibo confirmado de tu envío ${input.last4} - ${brandName}`,
    text,
    html,
  });
}

export async function sendPackageDeliveryEmail(input: {
  to?: string | null;
  clientName: string;
  businessName: string;
  trackingCode: string;
  last4: string;
  methodLabel: string;
  statusLabel: string;
  agency?: string | null;
  address?: string | null;
  notes?: string | null;
}) {
  if (!input.to) return;
  const brand = escapeHtml(input.businessName || "Go Shop");
  const firstName = escapeHtml(input.clientName.split(" ")[0] || "Cliente");
  const tracking = escapeHtml(input.trackingCode);
  const last4 = escapeHtml(input.last4);
  const method = escapeHtml(input.methodLabel);
  const status = escapeHtml(input.statusLabel);
  const portalLink = `${appBaseUrl()}/portal`;

  const detailsLines = [
    ...(input.agency ? [`Agencia / zona: ${input.agency}`] : []),
    ...(input.address ? [`Dirección / oficina: ${input.address}`] : []),
    ...(input.notes ? [`Indicaciones: ${input.notes}`] : []),
  ];

  const detailsHtml = detailsLines.length
    ? `<div style="margin:14px 0;padding:12px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;line-height:1.6;">
        ${detailsLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}
      </div>`
    : "";

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827;">
    <p style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 8px;">${brand}</p>
    <h1 style="font-size:20px;margin:0 0 12px;">Actualización de retiro / entrega, ${firstName}</h1>
    <p style="font-size:14px;line-height:1.6;margin:0 0 12px;">
      Tu solicitud de <strong>${method}</strong> para el paquete <strong>${tracking}</strong> (Últ. 4: <strong>${last4}</strong>) fue actualizada a:
    </p>
    <p style="display:inline-block;margin:0 0 12px;padding:7px 14px;background:#111827;color:#ffffff;border-radius:999px;font-weight:700;font-size:13px;">${status}</p>
    ${detailsHtml}
    <p style="margin:20px 0 0;">
      <a href="${escapeHtml(portalLink)}" style="display:inline-block;padding:12px 20px;background:#f59e0b;color:#111827;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Ver mi paquete en el portal</a>
    </p>
  </div>`;

  const text = [
    `Hola ${input.clientName.split(" ")[0] || "Cliente"},`,
    "",
    `Tu solicitud de ${input.methodLabel} para el paquete ${input.trackingCode} (Ult. 4: ${input.last4}) paso a: ${input.statusLabel}.`,
    ...detailsLines,
    "",
    `Ver en el portal: ${portalLink}`,
  ].join("\n");

  return sendEmail({
    to: input.to,
    brandName: input.businessName,
    subject: `Entrega ${input.statusLabel} - Paquete ${input.last4} (${input.businessName || "Go Shop"})`,
    text,
    html,
  });
}

export async function sendPaymentReminderEmail(input: {
  to?: string | null;
  clientName: string;
  clientCode: string;
  businessName: string;
  packages: {
    trackingCode: string;
    last4: string;
    originLabel: string;
    statusLabel: string;
    amountFormatted: string | null;
  }[];
  totalFormatted: string | null;
  whatsappNumber?: string | null;
  paymentAccounts: {
    label: string;
    methodLabel: string;
    currency: string;
    details: Record<string, string>;
    instructions: string | null;
  }[];
}) {
  if (!input.to) return { sent: false as const, error: "El cliente no tiene correo electrónico registrado." };
  const brandName = input.businessName || "Go Shop";
  const brand = escapeHtml(brandName);
  const firstName = escapeHtml(input.clientName.split(" ")[0] || "Cliente");
  const portalLink = `${appBaseUrl()}/portal`;

  const pkgRowsHtml = input.packages
    .map(
      (p) =>
        `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-family:monospace;font-size:12px;">${escapeHtml(p.trackingCode)} (…${escapeHtml(p.last4)})</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;">${escapeHtml(p.originLabel)} · ${escapeHtml(p.statusLabel)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-family:monospace;font-weight:700;font-size:13px;color:#065f46;">${escapeHtml(p.amountFormatted ?? "Por cotizar")}</td>
        </tr>`,
    )
    .join("");

  const totalBlockHtml = input.totalFormatted
    ? `<div style="margin:14px 0;padding:14px 16px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;color:#065f46;font-size:16px;">
         <strong>Total pendiente a pagar:</strong> <span style="font-family:monospace;font-size:18px;">${escapeHtml(input.totalFormatted)}</span>
       </div>`
    : "";

  const accountsHtml =
    input.paymentAccounts.length > 0
      ? `<div style="margin:16px 0;">
           <p style="font-size:13px;font-weight:700;margin:0 0 8px;color:#111827;">Cuentas disponibles para realizar tu pago:</p>
           ${input.paymentAccounts
             .map((a) => {
               const kv = Object.entries(a.details)
                 .filter(([, v]) => String(v ?? "").trim() !== "")
                 .map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(String(v))}</div>`)
                 .join("");
               return `<div style="margin-bottom:8px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;line-height:1.5;">
                 <div style="font-weight:700;color:#0f172a;">${escapeHtml(a.label)} (${escapeHtml(a.methodLabel)} · ${escapeHtml(a.currency)})</div>
                 ${kv}
                 ${a.instructions ? `<div style="color:#475569;margin-top:4px;">${escapeHtml(a.instructions)}</div>` : ""}
               </div>`;
             })
             .join("")}
         </div>`
      : "";

  const waText = [
    `Hola, soy el cliente #${input.clientCode} (${input.clientName}).`,
    `Envío el comprobante de pago de ${input.packages.length === 1 ? `mi paquete ${input.packages[0].trackingCode}` : `mis ${input.packages.length} paquetes`}${input.totalFormatted ? ` por ${input.totalFormatted}` : ""}.`,
  ].join(" ");
  const waUrl = input.whatsappNumber ? buildWaLink(input.whatsappNumber, waText) : null;

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:580px;margin:0 auto;padding:20px;color:#1f2937;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 10px;">Hola ${firstName},</p>
    <p style="margin:0 0 14px;">
      Te compartimos el resumen de ${
        input.packages.length === 1 ? "tu envío" : `tus ${input.packages.length} envíos`
      } (Código de cliente: <strong>${escapeHtml(input.clientCode)}</strong>) para coordinar el cierre y entrega:
    </p>
    <table style="width:100%;border-collapse:collapse;margin:10px 0 14px;border:1px solid #e5e7eb;">
      <thead>
        <tr style="background:#f8fafc;text-align:left;font-size:11px;color:#64748b;">
          <th style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">Guía</th>
          <th style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">Origen / Estado</th>
          <th style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">Monto</th>
        </tr>
      </thead>
      <tbody>${pkgRowsHtml}</tbody>
    </table>
    ${totalBlockHtml}
    ${accountsHtml}
    <p style="font-size:13px;line-height:1.5;color:#475569;margin:14px 0;">
      Cuando realices la transferencia, puedes subir tu comprobante en el portal o enviárnoslo por WhatsApp:
    </p>
    <div style="margin:14px 0 0;">
      <a href="${escapeHtml(portalLink)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Subir comprobante en el portal</a>${
        waUrl
          ? `<a href="${escapeHtml(waUrl)}" style="display:inline-block;margin:0 0 8px 0;padding:10px 18px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Enviar comprobante por WhatsApp</a>`
          : ""
      }
    </div>
    <p style="margin:18px 0 0;font-size:13px;color:#6b7280;">
      Si tienes alguna duda, responde directamente a este correo.<br/>
      Saludos,<br/>
      <strong>${brand}</strong>
    </p>
  </div>`;

  const pkgLinesText = input.packages.map(
    (p) => `- Guia ${p.trackingCode} (...${p.last4}) | ${p.originLabel} (${p.statusLabel}): ${p.amountFormatted ?? "Por cotizar"}`,
  );
  const accLinesText = input.paymentAccounts.map((a) => {
    const kv = Object.entries(a.details)
      .filter(([, v]) => String(v ?? "").trim() !== "")
      .map(([k, v]) => `${k}: ${v}`)
      .join(" | ");
    return `- ${a.label} (${a.methodLabel} - ${a.currency}): ${kv}${a.instructions ? ` | ${a.instructions}` : ""}`;
  });

  const text = [
    `Hola ${input.clientName.split(" ")[0] || "Cliente"} (${input.clientCode}),`,
    "",
    `Te compartimos el resumen de tus envios disponibles:`,
    ...pkgLinesText,
    ...(input.totalFormatted ? ["", `Total: ${input.totalFormatted}`] : []),
    ...(accLinesText.length ? ["", "Datos de cuentas:", ...accLinesText] : []),
    "",
    `Subir comprobante en el portal: ${portalLink}`,
    ...(waUrl ? [`Enviar comprobante por WhatsApp: ${waUrl}`] : []),
    "",
    `Si tienes alguna consulta, responde a este correo.`,
    `Saludos,`,
    brandName,
  ].join("\n");

  const subject =
    input.packages.length === 1
      ? `Resumen de tu envío ${input.packages[0].last4} - ${brandName}`
      : `Resumen de tus ${input.packages.length} envíos - ${brandName}`;

  return sendEmail({ to: input.to, brandName, subject, text, html });
}

export async function sendPasswordResetEmail(input: {
  to: string;
  userName: string;
  businessName: string;
  resetUrl: string;
  expiresMinutes?: number;
}) {
  const brandName = input.businessName || "Go Shop";
  const brand = escapeHtml(brandName);
  const firstName = escapeHtml(input.userName.split(" ")[0] || "Usuario");
  const minutes = input.expiresMinutes ?? 30;
  const safeUrl = escapeHtml(input.resetUrl);

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827;font-size:14px;line-height:1.6;">
    <p style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 8px;">${brand}</p>
    <h1 style="font-size:20px;margin:0 0 12px;">Recupera tu contraseña</h1>
    <p style="margin:0 0 12px;">Hola ${firstName},</p>
    <p style="margin:0 0 16px;">
      Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>${brand}</strong>.
      Usa el siguiente botón para elegir una nueva contraseña:
    </p>
    <p style="margin:20px 0;">
      <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#111827;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:14px;">Restablecer contraseña</a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#4b5563;">
      Este enlace vence en <strong>${minutes} minutos</strong> y solo puede usarse una vez. Si no solicitaste este cambio, puedes ignorar este correo de forma segura.
    </p>
    <p style="margin:16px 0 0;font-size:12px;color:#6b7280;word-break:break-all;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>
      <a href="${safeUrl}" style="color:#111827;">${safeUrl}</a>
    </p>
  </div>`;

  const text = [
    `Hola ${input.userName.split(" ")[0] || "Usuario"},`,
    "",
    `Recibimos una solicitud para restablecer tu contrasena en ${brandName}.`,
    `Abre este enlace para elegir una nueva contrasena (vence en ${minutes} minutos y es de un solo uso):`,
    input.resetUrl,
    "",
    "Si no solicitaste este cambio, ignora este correo.",
    "",
    brandName,
  ].join("\n");

  return sendEmail({
    to: input.to,
    brandName,
    subject: `Recupera tu contraseña - ${brandName}`,
    text,
    html,
  });
}
