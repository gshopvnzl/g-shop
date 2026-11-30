import { PrismaClient, type ItemStatus, type OrderStatus, type PackageStatus, type PaymentMethod, type ShipmentType, type User } from "@prisma/client";
type PackageOrigin = string;
import bcrypt from "bcryptjs";
import { calculateTotals } from "../src/lib/totals";
import { generateToken, hashToken } from "../src/lib/tokens";
import { nextClientCode } from "../src/lib/client-code";
import { DEFAULT_TEMPLATES, STATUS_FLOW, STATUS_ORDER } from "../src/lib/constants";

const prisma = new PrismaClient();

// Restricciones que Prisma no puede expresar en el schema (idempotente).
const CONSTRAINTS: [string, string, string][] = [
  ["ItemImage", "item_image_position_chk", `"position" BETWEEN 0 AND 2`],
  ["OrderItem", "item_qty_chk", `"quantity" > 0`],
  ["OrderItem", "item_price_chk", `"unitPrice" >= 0`],
  ["Payment", "payment_amount_chk", `"amount" > 0`],
];

type DemoItem = { title: string; store: string; size?: string; color?: string; qty: number; price: string };
type DemoOrder = {
  client: User;
  status: OrderStatus;
  items: DemoItem[];
  payFull?: boolean;
  partial?: { amount: string; method: PaymentMethod };
  tracking?: { carrier: string; number: string };
};

async function main() {
  for (const [table, name, check] of CONSTRAINTS) {
    await prisma.$executeRawUnsafe(
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${name}') THEN ALTER TABLE "${table}" ADD CONSTRAINT ${name} CHECK (${check}); END IF; END $$;`,
    );
  }

  // Los códigos de cliente (GS-1001…) salen de una secuencia: que arranque en 1001 como mínimo
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"ClientProfile"', 'clientNumber'), GREATEST(1000, COALESCE((SELECT MAX("clientNumber") FROM "ClientProfile"), 0)), true)`,
  );

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";
  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: process.env.SEED_ADMIN_NAME ?? "Administrador",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(password, 12),
    },
  });

  const warehouseEmail = (process.env.SEED_WAREHOUSE_EMAIL ?? "bodega@example.com").toLowerCase();
  const warehousePassword = process.env.SEED_WAREHOUSE_PASSWORD ?? "Bodega123!";
  const warehouse = await prisma.user.upsert({
    where: { email: warehouseEmail },
    update: {},
    create: {
      email: warehouseEmail,
      firstName: "Empleado",
      lastName: "Bodega",
      name: "Empleado Bodega",
      role: "WAREHOUSE",
      passwordHash: await bcrypt.hash(warehousePassword, 12),
    },
  });

  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      businessName: "Go Shop",
      whatsappNumber: "584121112233",
      supportPhone: "0412-1112233",
      tagline: "Agente de Compras",
      clientCodePrefix: "GS",
    },
  });

  for (const status of STATUS_ORDER) {
    await prisma.messageTemplate.upsert({
      where: { status },
      update: {},
      create: { status, body: DEFAULT_TEMPLATES[status] },
    });
  }

  if ((await prisma.paymentAccount.count()) === 0) {
    await prisma.paymentAccount.createMany({
      data: [
        { method: "ZELLE", currency: "USD", label: "Zelle principal", details: { Correo: "pagos@mipersonalshopper.com", Titular: "Go Shop" }, sortOrder: 0 },
        { method: "BINANCE_PAY", currency: "USD", label: "Binance Pay", details: { "Pay ID": "123456789" }, sortOrder: 1 },
        { method: "PAYPAL", currency: "USD", label: "PayPal", details: { Correo: "paypal@mipersonalshopper.com" }, instructions: "Envía como «Familiares y amigos».", sortOrder: 2 },
        { method: "BANK_TRANSFER", currency: "USD", label: "Transferencia bancaria", details: { Banco: "Banco Ejemplo", Cuenta: "0000-0000-00-0000000000", Titular: "Go Shop" }, sortOrder: 3 },
      ],
    });
  }

  if ((await prisma.warehouseAddress.count()) === 0) {
    // DATOS DE EJEMPLO: sustitúyelos por los reales en Admin → Ajustes → Direcciones de los almacenes.
    await prisma.warehouseAddress.createMany({
      data: [
        {
          label: "China (Guangzhou)",
          country: "China",
          sortOrder: 0,
          addressTemplate: "{name} {code}\nNo. 88 Baiyun Avenue, Warehouse B, Floor 2\nBaiyun District, Guangzhou, Guangdong 510000\nChina\nTel: +86 000 0000 0000",
        },
        {
          label: "EE.UU. (Miami)",
          country: "Estados Unidos",
          sortOrder: 1,
          addressTemplate: "{name} / {code}\n8200 NW 41st St, Suite {code}\nDoral, FL 33166\nUnited States\nTel: +1 305 000 0000",
        },
      ],
    });
  }

  let portalUrl: string | null = null;

  if (process.env.SEED_DEMO !== "false" && (await prisma.order.count()) === 0) {
    const demoPassword = await bcrypt.hash("Cliente123!", 12);
    const mk = async (firstName: string, lastName: string, mail: string, phone: string, nationalId: string, city: string, state: string, style: string) => {
      const found = await prisma.user.findUnique({ where: { email: mail } });
      if (found) return found;
      return prisma.$transaction(async (tx) => {
        const { clientNumber, clientCode } = await nextClientCode(tx);
        return tx.user.create({
          data: {
            firstName, lastName, name: `${firstName} ${lastName}`, email: mail, phone, role: "CLIENT", passwordHash: demoPassword,
            profile: {
              create: {
                clientNumber, clientCode, nationalId, whatsapp: phone, city, state, country: "Venezuela",
                addressLine1: "Av. Principal, Torre Ejemplo, Piso 4", stylePreferences: style, sizes: { top: "M", bottom: "30", shoe: "38" },
              },
            },
          },
        });
      });
    };
    const maria = await mk("María", "Pérez", "maria@example.com", "584121112233", "V12345678", "Caracas", "Distrito Capital", "Estilo minimalista, colores neutros. Le gusta Zara y Mango.");
    const luis = await mk("Luis", "Gómez", "luis@example.com", "584141234567", "V23456789", "Valencia", "Carabobo", "Ropa deportiva y sneakers.");

    const itemStatus: Record<OrderStatus, ItemStatus> = {
      DRAFT: "PENDING", QUOTED: "PENDING", APPROVED: "APPROVED", PURCHASED: "PURCHASED",
      IN_TRANSIT: "PURCHASED", DELIVERED: "PURCHASED", CANCELLED: "PENDING",
    };

    const demo = async (o: DemoOrder) => {
      const items = o.items.map((i) => ({ quantity: i.qty, unitPrice: i.price, status: itemStatus[o.status] }));
      const base = { feeType: "PERCENT" as const, feeValue: "10", shippingCost: "15", taxesAmount: "0", commissionsAmount: "0", discountAmount: "0" };
      const total = calculateTotals({ items, ...base, paidAmount: 0 }).total;
      const payments = o.payFull
        ? [{ amount: total.toFixed(2), method: "ZELLE" as PaymentMethod }]
        : o.partial ? [o.partial] : [];
      const paid = payments.reduce((a, p) => a + Number(p.amount), 0);
      const t = calculateTotals({ items, ...base, paidAmount: paid });

      const idx = STATUS_FLOW.indexOf(o.status);
      const day = 864e5;
      const at = (n: number) => new Date(Date.now() - n * day);

      const order = await prisma.order.create({
        data: {
          clientId: o.client.id,
          createdById: admin.id,
          status: o.status,
          currency: "USD",
          ...base,
          subtotal: t.subtotal.toFixed(2),
          feeAmount: t.feeAmount.toFixed(2),
          total: t.total.toFixed(2),
          paidAmount: t.paidAmount.toFixed(2),
          balanceDue: t.balanceDue.toFixed(2),
          localCurrency: o.client.id === maria.id ? "VES" : "COP",
          exchangeRate: o.client.id === maria.id ? "36.5" : "4100",
          carrier: o.tracking?.carrier,
          trackingNumber: o.tracking?.number,
          trackingUrl: o.tracking ? `https://www.google.com/search?q=${o.tracking.number}` : undefined,
          estimatedDelivery: o.status === "IN_TRANSIT" ? new Date(Date.now() + 6 * day) : undefined,
          createdAt: at(14),
          quoteSentAt: idx >= 1 ? at(12) : undefined,
          quoteExpiresAt: o.status === "QUOTED" ? new Date(Date.now() + 6 * day) : undefined,
          approvedAt: idx >= 2 ? at(10) : undefined,
          purchasedAt: idx >= 3 ? at(8) : undefined,
          shippedAt: idx >= 4 ? at(5) : undefined,
          deliveredAt: idx >= 5 ? at(1) : undefined,
          items: {
            create: o.items.map((i, n) => ({
              position: n, title: i.title, store: i.store, size: i.size, color: i.color,
              quantity: i.qty, unitPrice: i.price, status: itemStatus[o.status],
              purchasedAt: itemStatus[o.status] === "PURCHASED" ? at(8) : undefined,
            })),
          },
          payments: {
            create: payments.map((p) => ({
              amount: p.amount, currency: "USD", exchangeRate: "1", amountInOrderCurrency: p.amount,
              method: p.method, status: "CONFIRMED" as const, paidAt: at(10), confirmedAt: at(10),
              reference: "DEMO-" + Math.floor(Math.random() * 90000 + 10000), recordedById: admin.id,
            })),
          },
          history: {
            create: STATUS_FLOW.slice(0, idx + 1).map((s, n) => ({
              fromStatus: n === 0 ? null : STATUS_FLOW[n - 1], toStatus: s, changedById: admin.id, createdAt: at(14 - n * 2),
            })),
          },
        },
      });
      return order;
    };

    const orderDelivered = await demo({ client: maria, status: "DELIVERED", payFull: true, items: [
      { title: "Vestido midi floral", store: "Zara", size: "M", color: "Azul", qty: 1, price: "49.90" },
      { title: "Bolso bandolera de cuero", store: "Amazon", color: "Camel", qty: 1, price: "35.00" },
    ] });
    const orderTransit = await demo({ client: luis, status: "IN_TRANSIT", payFull: true, tracking: { carrier: "DHL", number: "JD014600003SE" }, items: [
      { title: "Zapatillas running", store: "Nike", size: "42", color: "Negro", qty: 1, price: "120.00" },
      { title: "Camiseta técnica", store: "Nike", size: "L", color: "Gris", qty: 2, price: "28.00" },
    ] });
    const orderApproved = await demo({ client: maria, status: "APPROVED", partial: { amount: "60.00", method: "BINANCE_PAY" }, items: [
      { title: "Blazer oversize", store: "Mango", size: "M", color: "Beige", qty: 1, price: "79.99" },
      { title: "Jeans rectos", store: "Zara", size: "30", color: "Azul claro", qty: 1, price: "39.95" },
    ] });
    const quoted = await demo({ client: luis, status: "QUOTED", items: [
      { title: "Chaqueta cortavientos", store: "Adidas", size: "L", color: "Verde", qty: 1, price: "85.00" },
      { title: "Mochila 25L", store: "Amazon", color: "Negro", qty: 1, price: "42.50" },
      { title: "Gorra", store: "Adidas", qty: 1, price: "22.00" },
    ] });
    await demo({ client: maria, status: "DRAFT", items: [{ title: "Perfume 100 ml", store: "Sephora", qty: 1, price: "95.00" }] });

    // Paquetes de demostración (incluye uno «Por recibir»: el shopper ya compró y aún no llega)
    const mkPkg = (o: {
      clientId: string; trackingCode: string; status: PackageStatus; shipmentType: ShipmentType; daysAgo: number; origin: PackageOrigin; orderId?: string;
      weightKg?: string; dims?: [string, string, string]; store?: string; description?: string; lotNumber?: string;
    }) => {
      const pre = o.status === "PRE_ALERT";
      const at = (d: number) => new Date(Date.now() - d * 864e5);
      return prisma.package.create({
        data: {
          clientId: o.clientId, trackingCode: o.trackingCode, status: o.status, shipmentType: o.shipmentType, origin: o.origin, orderId: o.orderId,
          store: o.store, description: o.description, lotNumber: o.lotNumber, carrier: pre ? undefined : "Amazon Logistics",
          weightKg: o.weightKg, lengthCm: o.dims?.[0], widthCm: o.dims?.[1], heightCm: o.dims?.[2],
          createdAt: at(o.daysAgo),
          receivedAt: pre ? undefined : at(o.daysAgo),
          receivedById: pre ? undefined : warehouse.id,
          estimatedArrivalDate: new Date(Date.now() + (8 - o.daysAgo) * 864e5),
          readyForPickupAt: o.status === "READY_FOR_PICKUP" || o.status === "DELIVERED" ? at(1) : undefined,
          deliveredDate: o.status === "DELIVERED" ? new Date() : undefined,
          notes: pre ? undefined : "Caja en buen estado.",
          history: {
            create: pre
              ? [{ fromStatus: null, toStatus: "PRE_ALERT", changedById: warehouse.id, note: "Compra registrada: por recibir" }]
              : [
                  { fromStatus: null, toStatus: "RECEIVED_AT_WAREHOUSE", changedById: warehouse.id, note: "Recibido en bodega" },
                  ...(o.status !== "RECEIVED_AT_WAREHOUSE" ? [{ fromStatus: "RECEIVED_AT_WAREHOUSE" as const, toStatus: o.status, changedById: warehouse.id }] : []),
                ],
          },
        },
      });
    };
    await mkPkg({ clientId: maria.id, trackingCode: "SHEIN-88123456", origin: "CHINA", status: "PRE_ALERT", shipmentType: "AIR", daysAgo: 1, store: "Shein", description: "Vestidos de verano (3)" });
    await mkPkg({ clientId: maria.id, trackingCode: "TBA312345678901", origin: "USA", orderId: orderApproved.id, status: "RECEIVED_AT_WAREHOUSE", shipmentType: "AIR", daysAgo: 2, weightKg: "1.250", dims: ["30", "20", "15"], store: "Amazon", description: "Auriculares inalámbricos", lotNumber: "L-2026-014" });
    await mkPkg({ clientId: maria.id, trackingCode: "1Z999AA10123456784", origin: "USA", orderId: orderApproved.id, status: "IN_TRANSIT", shipmentType: "EXPRESS", daysAgo: 4, weightKg: "3.800", dims: ["45", "35", "25"], store: "Zara", description: "Ropa de temporada", lotNumber: "L-2026-012" });
    await mkPkg({ clientId: maria.id, trackingCode: "TBA555000111222", origin: "USA", status: "READY_FOR_PICKUP", shipmentType: "AIR", daysAgo: 6, weightKg: "0.900", dims: ["25", "18", "10"], store: "Sephora", description: "Perfume 100 ml", lotNumber: "L-2026-010" });
    await mkPkg({ clientId: luis.id, trackingCode: "9400111899223344556677", origin: "USA", orderId: orderTransit.id, status: "DELIVERED", shipmentType: "SEA", daysAgo: 12, weightKg: "2.100", dims: ["40", "30", "20"], store: "Nike", description: "Zapatillas running", lotNumber: "L-2026-003" });
    await mkPkg({ clientId: luis.id, trackingCode: "TBA777888999000", origin: "OTHER", status: "RECEIVED_AT_WAREHOUSE", shipmentType: "SEA", daysAgo: 0, weightKg: "5.400", dims: ["60", "40", "30"], store: "Amazon", description: "Mochila y accesorios" });

    // Enlace de portal de demostración (válido 60 días) para la orden cotizada
    const token = generateToken();
    await prisma.accessToken.create({
      data: { tokenHash: hashToken(token), purpose: "ORDER_ACCESS", orderId: quoted.id, expiresAt: new Date(Date.now() + 60 * 864e5) },
    });
    portalUrl = `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/o/${token}`;
  }

  console.log("\n✔ Base de datos lista");
  console.log(`  Admin:   ${email}  /  ${password}`);
  console.log(`  Bodega:  ${warehouseEmail}  /  ${warehousePassword}`);
  if (process.env.SEED_DEMO !== "false") console.log("  Clientes de demo: maria@example.com y luis@example.com  /  Cliente123!");
  if (portalUrl) console.log(`  Portal de demostración (orden cotizada):\n  ${portalUrl}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
