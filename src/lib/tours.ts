// Contenido de los tutoriales guiados. Módulo de datos puro (se importa en cliente y servidor, y se prueba con Vitest).
// Cada paso puede apuntar a un elemento con data-tour="..." (o cualquier selector CSS); si el elemento no existe
// (por ejemplo, aún no hay órdenes) el paso se muestra centrado, sin romper el recorrido.

export type TourArea = "client" | "admin" | "warehouse";

export type TourStep = {
  title: string;
  body: string;
  /** Selector CSS del elemento a resaltar. Sin selector = paso centrado. */
  target?: string;
  /** Si se indica y no es la página actual, el recorrido navega hasta ella. */
  path?: string;
  /** Abre el <details> que contiene al elemento antes de resaltarlo. */
  open?: boolean;
};

export type Tour = {
  id: string;
  area: TourArea;
  title: string;
  description: string;
  minutes: number;
  /** Página donde empieza. Sin startPath, el tutorial solo se inicia desde la pantalla correspondiente. */
  startPath?: string;
  /** Expresión regular (texto) de las rutas donde el tutorial es el «de esta pantalla». */
  pathMatch?: string;
  /** Texto de ayuda cuando el tutorial solo se puede iniciar desde su pantalla. */
  hint?: string;
  steps: TourStep[];
};

const t = (x: Tour): Tour => ({
  ...x,
  steps: x.steps.map((s, i) => (i === 0 && x.startPath && !s.path ? { ...s, path: x.startPath } : s)),
});

const dt = (name: string) => `[data-tour="${name}"]`;

export const TOURS: Tour[] = [
  // ───────────────────────────── CLIENTE ─────────────────────────────
  t({
    id: "client-start",
    area: "client",
    title: "Conoce tu panel",
    description: "Recorrido general: tu código, cómo pre-alertar paquetes, el estado de tus envíos, cotizaciones y tus datos.",
    minutes: 2,
    startPath: "/portal",
    pathMatch: "^/portal$",
    steps: [
      { title: "¡Bienvenido(a) a tu panel!", body: "En un par de minutos verás cómo pre-alertar tus compras, seguir tus envíos, pedir cotizaciones y mantener tus datos al día. Avanza con los botones o con las flechas del teclado, y sal cuando quieras con Esc." },
      { target: dt("c-support"), title: "Soporte directo", body: "Aquí está el teléfono de soporte y un botón verde para escribirnos por WhatsApp cuando necesites ayuda." },
      { target: dt("c-id"), title: "Tu Código de Cliente", body: "Es tu identificador único. Compártelo cuando nos escribas y te reconocemos al instante. A su lado ves cuántos paquetes tienes activos." },
      { target: dt("c-profile"), title: "Perfil y datos", body: "Desde aquí editas tu nombre, correo, teléfono, estado, ciudad y dirección de entrega. Mantenerlos al día evita retrasos con tus envíos." },
      { target: dt("c-chips"), title: "El resumen de tus envíos", body: "Cada contador es un estado: Por recibir (tus pre-alertas y compras en camino), En aduana / Origen (ya está en nuestro almacén de USA, China u otro), En tránsito, En Venezuela (listo para retirar) y Entregados. Pulsa uno para filtrar la lista." },
      { target: dt("c-prealert"), title: "Pre-alertar un paquete", body: "Cuando compres en Shein, Amazon, AliExpress, Temu u otra tienda, pulsa aquí para avisarnos dentro de la app con el número de seguimiento, cantidad de paquetes, tienda y (opcional) peso y dimensiones." },
      { target: dt("c-payment-summary"), title: "Total a pagar y comprobante", body: "Apenas llegue un paquete a bodega verás aquí el aviso con el monto en su moneda (€ para Colombia, $ para el resto), los métodos de pago y el botón «Ver métodos y subir comprobante» para reportar tu pago sin salir del portal." },
      { target: dt("c-delivery-option"), title: "Elige cómo retirar o recibir", body: "Desde este banner puedes elegir si vas a retirar tu paquete en almacén, si lo quieres por delivery en destino o si prefieres envío nacional (MRW, Zoom, Tealca, Domesa…)." },
      { target: dt("c-prealerts"), title: "Mis pre-alertas", body: "Aquí siempre tienes a la vista tus pre-alertas pendientes de llegar al almacén. Mientras estén «Por recibir» puedes editarlas o cancelarlas directamente. Cuando lleguen, pasarán automáticamente a «Mis envíos» y verás el aviso en «Actualizaciones recientes»." },
      { target: dt("c-quote-wa"), title: "Cotizar por WhatsApp", body: "Abre un chat con nosotros con un mensaje ya escrito que incluye tu código. Ideal para consultas rápidas." },
      { target: dt("c-quote-detail"), title: "Cotización detallada", body: "Si ya tienes los enlaces de lo que quieres comprar, este formulario arma el mensaje completo con tus productos y lo envía por WhatsApp." },
      { target: dt("c-filters"), title: "Consulta tu paquete", body: "Filtra por estado, tipo de envío, medidas o peso, o busca por número de tracking, tienda, lote o nombre. Los filtros quedan en la dirección de la página, por si quieres guardarla." },
      { target: dt("c-list"), title: "Tus envíos", body: "Cada tarjeta muestra el origen (USA, China o Colombia), el progreso paso a paso, fotos, sub-paquetes, estado de pago (Por pagar, Comprobante en revisión o Pagado), peso, dimensiones y fechas. Toca el paquete para ver su historial de movimientos." },
      { target: dt("c-shipping"), open: true, title: "Datos de envío", body: "Cuando te pidamos enviar algo a nuestro almacén, aquí encuentras la dirección (con tu código ya incluido). Si necesitas la etiqueta de envío, la solicitas por WhatsApp desde aquí mismo." },
      { target: dt("c-delivery"), open: true, title: "Datos de entrega", body: "Estos son los datos que tenemos para entregarte tus pedidos. Si algo cambió, actualízalo en «Perfil y datos»." },
      { title: "¡Listo!", body: "Puedes repetir este recorrido o ver otros tutoriales cuando quieras desde el botón flotante «Ayuda» (también puedes arrastrarlo y fijarlo en el borde de la pantalla que prefieras)." },
    ],
  }),
  t({
    id: "client-pay-packages",
    area: "client",
    title: "Cómo pagar y subir comprobante de envío",
    description: "Consulta los métodos de pago disponibles, sube el capture de tu pago y sigue su confirmación.",
    minutes: 1,
    startPath: "/portal",
    steps: [
      { title: "Paga tus envíos desde el portal", body: "Cuando tus paquetes ya están registrados y cotizados, puedes ver el monto exacto, consultar las cuentas disponibles y subir tu comprobante en segundos." },
      { target: dt("c-payment-summary"), title: "Resumen y métodos de pago", body: "Aquí ves el total pendiente de tus paquetes activos en su moneda (€ para Colombia, $ para el resto). Pulsa «Ver métodos y subir comprobante» para ver Zelle, Pago Móvil, Binance o transferencias activas." },
      { target: dt("c-list"), title: "Confirmación automática", body: "Al subir el comprobante tus paquetes pasan a «Comprobante en revisión». Cuando administración confirme el pago, verás la insignia verde «Pagado ✓» y recibirás un correo de confirmación." },
    ],
  }),
  t({
    id: "client-prealert",
    area: "client",
    title: "Cómo pre-alertar un paquete",
    description: "Avisa dentro de la app cuando tu compra va camino al almacén y consulta tus pre-alertas activas.",
    minutes: 1,
    startPath: "/portal",
    steps: [
      { title: "Pre-alerta tus compras", body: "Pre-alertar avisa a nuestro equipo que un paquete tuyo viene en camino para agilizar su recepción. Ten a la mano el número de seguimiento, la tienda y cuántos paquetes trae esa guía." },
      { target: dt("c-prealert"), title: "Abre el formulario", body: "Pulsa «Pre-alertar paquete». Indica el número de seguimiento, cantidad de paquetes, tienda (Shein, Amazon, AliExpress, Temu u otra), almacén y tipo de envío. El peso y las dimensiones (alto × ancho × largo) son opcionales." },
      { target: dt("c-prealerts"), title: "Revisa, edita o cancela", body: "Al enviar verás una notificación de confirmación y la pre-alerta quedará visible aquí con su tienda, cantidad y datos. Si te equivocaste en un dato, puedes editarla o cancelarla mientras siga en «Por recibir»." },
      { target: dt("c-chips"), title: "Seguimiento automático", body: "Tu pre-alerta aparece en «Por recibir». Apenas el paquete llegue al almacén, bodega completará su peso y medidas finales y avanzará su estado." },
    ],
  }),
  t({
    id: "client-quote",
    area: "client",
    title: "Cómo pedir una cotización",
    description: "Arma tu solicitud con los enlaces de tus productos y envíala por WhatsApp.",
    minutes: 1,
    startPath: "/portal/cotizar",
    pathMatch: "^/portal/cotizar$",
    steps: [
      { title: "Pide tu cotización", body: "Te guiamos para armar una solicitud completa. Al final se abre WhatsApp con el mensaje listo; no se envía nada hasta que tú pulses «Enviar» en WhatsApp." },
      { target: dt("q-name"), title: "Tu nombre", body: "Aparece ya completo. Tu Código de Cliente irá incluido en el mensaje para identificarte rápido." },
      { target: dt("q-product"), title: "El producto", body: "Pega el enlace de la tienda online, indica la cantidad y, en «detalles», la talla, el color o cualquier dato importante." },
      { target: dt("q-add"), title: "Más productos", body: "Puedes añadir hasta 10 productos en la misma solicitud." },
      { target: dt("q-notes"), title: "Observaciones", body: "Cuéntanos si tienes una fecha límite, un presupuesto o alguna duda. Es opcional." },
      { target: dt("q-send"), title: "Enviar por WhatsApp", body: "Al pulsar este botón se abre WhatsApp con tu solicitud ordenada. Revisa el mensaje y envíalo. Te responderemos con tu cotización." },
    ],
  }),
  t({
    id: "client-shipping",
    area: "client",
    title: "Direcciones del almacén y etiqueta de envío",
    description: "Cómo usar la dirección del almacén y cómo pedir tu etiqueta de envío.",
    minutes: 1,
    startPath: "/portal",
    steps: [
      { target: dt("c-shipping"), open: true, title: "Datos de envío", body: "Aquí están las direcciones de nuestros almacenes (por ejemplo China y EE.UU.). Úsalas solo cuando tu agente de compras te lo indique." },
      { target: dt("c-wh-address"), open: true, title: "Dirección del almacén", body: "Cópiala con el botón. Fíjate en que tu Código de Cliente ya viene incluido: es lo que permite que el almacén reconozca tu paquete. Después regístralo con el botón «Pre-alertar paquete» en tu panel." },
      { target: dt("c-wh-label-request"), open: true, title: "Solicitar la etiqueta de envío", body: "La etiqueta no se genera aquí: pídela con este botón. Se abre WhatsApp con un mensaje listo que incluye tu código y el almacén; solo tienes que enviarlo y te la mandamos." },
    ],
  }),
  t({
    id: "client-profile",
    area: "client",
    title: "Cómo editar mis datos",
    description: "Actualiza tu dirección, tu teléfono y tu contraseña.",
    minutes: 1,
    startPath: "/portal",
    steps: [
      { target: dt("c-profile"), title: "Perfil y datos", body: "Pulsa aquí para abrir el formulario. Puedes cambiar nombre, apellido, correo, teléfono, estado, ciudad y dirección exacta. La cédula y el código no se editan desde aquí." },
      { target: dt("c-settings"), title: "Contraseña", body: "El engranaje abre directamente la pestaña para cambiar tu contraseña. Necesitas escribir la actual." },
      { target: dt("c-delivery"), open: true, title: "Revisa tus datos de entrega", body: "Aquí ves cómo quedan tus datos. Si cambias el correo, te pediremos tu contraseña actual para confirmar que eres tú." },
    ],
  }),

  // ───────────────────────────── ADMINISTRACIÓN ─────────────────────────────
  t({
    id: "admin-start",
    area: "admin",
    title: "Recorrido por el panel",
    description: "Dónde está cada cosa y cómo se conectan clientes, órdenes, pagos y paquetes.",
    minutes: 3,
    startPath: "/admin",
    pathMatch: "^/admin$",
    steps: [
      { title: "Bienvenido(a) al panel de administración", body: "Verás dónde está cada cosa y cómo se conectan clientes, órdenes, pagos y paquetes. Avanza con los botones o las flechas del teclado; Esc para salir." },
      { target: dt("nav-ordenes"), title: "Órdenes", body: "Tablero con todas las órdenes por estado: Borrador → Cotizado → Aprobado → Comprado → En tránsito → Entregado. Aquí cotizas, cobras y das seguimiento." },
      { target: dt("nav-clientes"), title: "Clientes", body: "Tu CRM: ficha con contacto, dirección, tallas y gustos, su Código de Cliente y todo su historial." },
      { target: dt("nav-pagos"), title: "Pagos", body: "Lista de pagos recibidos y verificación de los que estén por confirmar." },
      { target: dt("nav-paquetes"), title: "Paquetes", body: "Los paquetes de bodega, todos vinculados al Código de Cliente. Registra, filtra, cambia estados en lote y reasigna." },
      { target: dt("nav-equipo"), title: "Equipo", body: "Crea y desactiva a los empleados de bodega. Solo ven la recepción de paquetes, nunca finanzas." },
      { target: dt("nav-bodega"), title: "Bodega", body: "La pantalla de recepción: busca al cliente por código o cédula y registra el paquete en segundos." },
      { target: dt("nav-ajustes"), title: "Ajustes", body: "Nombre del negocio, lema, WhatsApp, tarifa por defecto, anticipo, cuentas de pago, direcciones de almacén y mensajes de WhatsApp." },
      { target: dt("page-actions"), title: "Accesos directos", body: "Crea una orden o registra un cliente sin pasar por el menú." },
      { target: dt("dash-kpis"), title: "Los números del mes", body: "Órdenes activas, facturado, cobrado y saldo por cobrar. Se separan por moneda: nunca se suman USD con bolívares." },
      { target: dt("dash-attention"), title: "Lo que requiere tu atención", body: "Cotizaciones respondidas por el cliente, pagos pendientes por confirmar (órdenes y comprobantes subidos desde el portal) y pre-alertas por recibir. Pulsa cualquiera para ir directo." },
      { target: dt("dash-pkg-proofs"), title: "Comprobantes del portal por confirmar", body: "Cuando un cliente sube su comprobante de pago de envíos desde el portal, aparece aquí de inmediato para que veas el recibo y pulses «Confirmar» o «Rechazar» en un clic." },
      { target: dt("dash-delivery-requests"), title: "Solicitudes de retiro / entrega", body: "Aquí llegan las preferencias que eligen los clientes desde su portal (Retiro en almacén, Delivery en destino o Envío nacional) para que las confirmes en un clic." },
      { target: dt("dash-prealerts"), title: "Pre-alertas recientes", body: "Aquí llegan en tiempo real las pre-alertas que los clientes crean desde su portal, con su tracking, tienda, cantidad de paquetes, código de cliente y origen. Pulsa una para abrirla directo en Paquetes o «Ver todas»." },
      { target: dt("dash-status"), title: "Órdenes por estado", body: "Una mirada rápida a cómo está distribuido tu trabajo." },
      { target: dt("nav-ayuda"), title: "Ayuda", body: "Aquí vuelves a ver este recorrido y los demás tutoriales (clientes, órdenes, paquetes, pre-alertas, ajustes) cuando quieras." },
      { title: "Sugerencia para empezar", body: "Completa primero «Ajustes» (WhatsApp, tarifa, cuentas de pago y almacenes) y luego sigue el tutorial «Registrar un cliente»." },
    ],
  }),
  t({
    id: "admin-prealerts",
    area: "admin",
    title: "Gestionar pre-alertas de clientes",
    description: "Revisa las pre-alertas enviadas desde el portal del cliente y complétalas cuando lleguen a bodega.",
    minutes: 1,
    startPath: "/admin",
    steps: [
      { title: "Pre-alertas en la app", body: "Cuando un cliente pre-alerta un paquete desde su portal, queda registrado automáticamente en estado «Por recibir» con su número de seguimiento, tienda, cantidad de paquetes y (si los indicó) peso y medidas." },
      { target: dt("dash-attention"), title: "Contador de pendientes", body: "En «Requiere tu atención» ves cuántas pre-alertas están esperando recepción. Al pulsar ese enlace vas directo a la lista filtrada por «Por recibir»." },
      { target: dt("dash-prealerts"), title: "Pre-alertas recientes", body: "Muestra las últimas pre-alertas con código de cliente, tienda, cantidad de paquetes, origen y dimensiones estimadas. Haz clic en cualquiera para buscar ese tracking en Paquetes." },
      { path: "/admin/packages", target: dt("pkg-table"), title: "Recibir y actualizar", body: "En Paquetes puedes filtrar por «Por recibir», editar el peso, las dimensiones, la tienda o la cantidad real cuando llegue a bodega, o usar «Mover a…» para pasarlo a «En bodega»." },
    ],
  }),
  t({
    id: "admin-client",
    area: "admin",
    title: "Registrar un cliente",
    description: "Alta de un cliente y asignación automática de su Código de Cliente.",
    minutes: 1,
    startPath: "/admin/clients/new",
    pathMatch: "^/admin/clients/new$",
    steps: [
      { title: "Registrar un cliente", body: "Al guardar, el sistema le asigna su Código de Cliente único (por ejemplo GS-1042), que lo identifica en paquetes, bodega y mensajes." },
      { target: dt("client-contact"), title: "Contacto", body: "Nombre, apellido, cédula (obligatoria), teléfono con código de país (ej. 584121234567) y correo. El teléfono se usa para los avisos por WhatsApp." },
      { target: dt("client-address"), title: "Dirección de entrega", body: "Se copia a cada orden cuando la cotizas, así queda registrada tal como estaba ese día." },
      { target: dt("client-style"), title: "Gustos y tallas", body: "Te ayudan a comprar mejor para esa persona. Las notas internas el cliente nunca las ve." },
      { target: dt("form-submit"), title: "Guardar", body: "Se crea el cliente y ves su ficha, desde donde puedes crearle una orden directamente." },
    ],
  }),
  t({
    id: "admin-order-new",
    area: "admin",
    title: "Crear una orden y su presupuesto",
    description: "Cliente, tarifas y productos: el total se calcula solo.",
    minutes: 2,
    startPath: "/admin/orders/new",
    pathMatch: "^/admin/orders/new$",
    steps: [
      { title: "Crear una orden", body: "Elige el cliente, define las tarifas y agrega los productos. El presupuesto se calcula automáticamente." },
      { target: 'select[name="clientId"]', title: "Cliente", body: "Selecciona a quién pertenece la orden. Si aún no existe, primero regístralo en Clientes." },
      { target: dt("order-params"), title: "Moneda y tarifas", body: "Moneda de la orden, tarifa del personal shopper (porcentaje o monto fijo), envío, impuestos, comisiones y descuento. Puedes dejar una referencia en moneda local." },
      { target: dt("order-items"), title: "Productos", body: "Título, enlace, tienda, talla y color, cantidad y precio. Las fotos (hasta 3 por producto) se suben después, en la ficha de la orden." },
      { target: dt("order-preview"), title: "Vista previa del presupuesto", body: "Se actualiza mientras escribes. Al guardar, el servidor recalcula el total definitivo." },
      { target: dt("form-submit"), title: "Crear la orden", body: "Queda en Borrador. Desde su ficha la envías al cliente como cotización." },
    ],
  }),
  t({
    id: "admin-orders",
    area: "admin",
    title: "Tablero de órdenes y estados",
    description: "Cómo moverse por el tablero, filtrar en vivo y qué significa cada estado.",
    minutes: 1,
    startPath: "/admin/orders",
    pathMatch: "^/admin/orders$",
    steps: [
      { title: "Tablero de órdenes", body: "Cada columna muestra un estado con su franja de color, cantidad y monto total acumulado: Borrador → Cotizado → Aprobado → Comprado → En tránsito → Entregado (y Cancelado)." },
      { target: dt("kanban"), title: "Filtrar y mover órdenes", body: "Usa el buscador superior para filtrar por #orden o cliente, o pulsa «Ocultar canceladas» para ganar espacio. Arrastra una tarjeta a otra columna o usa su selector para cambiar de estado." },
      { target: 'article[draggable="true"]', title: "La tarjeta", body: "Muestra el número, cantidad de productos, cliente, total y si está «Pagada» o con saldo pendiente. «Cotización respondida» indica que el cliente ya revisó los productos." },
      { target: dt("page-actions"), title: "Vistas y nueva orden", body: "Cambia entre Tablero y Lista (paginada de 50 en 50), o crea una orden nueva." },
    ],
  }),
  t({
    id: "admin-client-detail",
    area: "admin",
    title: "Historial logístico y clave del cliente",
    description: "Revisa paquetes activos, montos en su moneda, historial de entregas y cambia su clave de acceso.",
    minutes: 2,
    pathMatch: "^/admin/clients/(?!new$)[^/]+$",
    hint: "Abre cualquier cliente desde «Clientes» y pulsa Ayuda → «Tutorial de esta pantalla».",
    steps: [
      { title: "Ficha completa del cliente", body: "Desde aquí gestionas todos los datos del cliente, su acceso al portal y su historial logístico completo sin salir de su perfil." },
      { target: dt("client-logistics"), title: "Resumen e historial logístico", body: "Ves cuántos paquetes tiene activos, el monto actual por cobrar en su moneda (€ para Colombia, $ para el resto), el histórico entregado, el desglose por bodega y la línea de tiempo de cada envío. También puedes aprobar pagos, imprimir etiquetas, registrar un paquete o enviarle su resumen por WhatsApp." },
      { target: dt("client-pref-rates"), title: "Tarifa preferencial del cliente (VIP)", body: "Asigna aquí una tarifa especial permanente por bodega (Colombia, China, EE.UU.) para este cliente. Se aplicará automáticamente a todos sus paquetes sin tener que escribirla uno por uno." },
      { target: dt("client-password"), title: "Cambiar clave de acceso", body: "Si el cliente olvidó su contraseña del portal, asígnale una nueva aquí mismo (mínimo 8 caracteres) y compártesela para que vuelva a entrar." },
    ],
  }),
  t({
    id: "admin-payments",
    area: "admin",
    title: "Verificar y consultar pagos",
    description: "Cómo filtrar pagos de órdenes y envíos del portal, revisar comprobantes y confirmar o rechazar reportes.",
    minutes: 2,
    startPath: "/admin/payments",
    pathMatch: "^/admin/payments$",
    steps: [
      { target: dt("pay-summary"), title: "Resumen de pagos", body: "Arriba ves el total combinado (órdenes + comprobantes de paquetes del portal) de pagos «Por verificar», «Confirmados» y registrados. Pulsa cualquiera para filtrar al instante." },
      { target: dt("pay-filters"), title: "Filtrar y buscar", body: "Cambia entre estados (Todos, Por verificar, Confirmado, Rechazado) o busca por cliente, código, guía, #orden o referencia." },
      { target: dt("pay-packages"), title: "Pagos de paquetes / envíos", body: "Aquí llegan los comprobantes que los clientes suben desde su portal. Abre el «Comprobante» y pulsa «Confirmar» (marca Pagado y le envía correo automático al cliente) o «Rechazar»." },
      { target: dt("pay-table"), title: "Pagos de órdenes de compra", body: "Los pagos de órdenes por verificar aparecen primero. Puedes abrir el comprobante, confirmar el pago o rechazarlo (el saldo de la orden se recalcula automáticamente)." },
    ],
  }),
  t({
    id: "admin-order-detail",
    area: "admin",
    title: "Gestionar una orden de principio a fin",
    description: "Cotizar, cobrar, comprar, enviar y avisar al cliente desde la ficha de la orden.",
    minutes: 3,
    pathMatch: "^/admin/orders/(?!new$)[^/]+$",
    hint: "Abre cualquier orden desde «Órdenes» y pulsa Ayuda → «Tutorial de esta pantalla».",
    steps: [
      { title: "La ficha de la orden", body: "Aquí llevas una compra de principio a fin. Te mostramos cada bloque en el orden en que normalmente lo usas." },
      { target: dt("od-stepper"), title: "Progreso", body: "Los hitos de la orden con sus fechas. Si el cliente ya respondió la cotización, verás un aviso aquí." },
      { target: dt("od-items"), title: "Productos", body: "Se editan mientras la orden esté en Borrador. Sube fotos reales (hasta 3) y, cuando la orden esté Aprobada, marca cada producto como «Comprado» o «Sin stock»." },
      { target: dt("od-budget"), title: "Presupuesto", body: "Subtotal + tarifa + envío + impuestos + comisiones − descuento. La barra muestra cuánto se ha cobrado y cuánto falta." },
      { target: dt("od-status"), title: "Cambiar estado", body: "Solo aparece el siguiente paso permitido. Aprobar exige el anticipo cobrado, Comprado exige todos los productos comprados y Entregado exige saldo 0 (puedes «Forzar» con una nota). Tras cada cambio puedes avisar por WhatsApp." },
      { target: dt("od-payments"), title: "Pagos", body: "Registra pagos parciales o totales con método, tasa de cambio si pagó en otra moneda y comprobante. Un pago no se borra: se rechaza y queda en el historial." },
      { target: dt("od-tracking"), title: "Envío y rastreo", body: "Transportista, número de guía y fecha estimada. El cliente lo ve en su portal." },
      { target: dt("od-docs"), title: "Documentos", body: "Facturas, recibos o guías. Tú decides si el cliente puede verlos." },
      { target: dt("od-packages"), title: "Paquetes en bodega", body: "Los paquetes vinculados a esta orden, con su origen y estado. El cliente los ve también en el seguimiento de su orden. Se vinculan al registrar o editar el paquete." },
      { target: dt("page-actions"), title: "WhatsApp y enlace del portal", body: "«Enviar por WhatsApp» arma el mensaje del estado actual. «Copiar enlace del portal» genera el enlace de seguimiento para el cliente, sin contraseña." },
      { target: dt("od-history"), title: "Historial", body: "Quién cambió qué y cuándo. Todo queda registrado." },
    ],
  }),
  t({
    id: "admin-packages",
    area: "admin",
    title: "Paquetes, lotes, cobros y etiquetas",
    description: "Registrar, recibir pre-alertas, subir sub-paquetes, mover lotes completos, cobrar, imprimir etiquetas y exportar CSV.",
    minutes: 3,
    startPath: "/admin/packages",
    pathMatch: "^/admin/packages$",
    steps: [
      { target: dt("pkg-summary"), title: "Resumen por estado", body: "Contadores clicables para filtrar rápido por Pre-alertas (Por recibir), En bodega origen, En tránsito o En Venezuela." },
      { target: dt("pkg-export"), title: "Exportar Excel (CSV)", body: "Descarga el manifiesto de carga en formato compatible con Excel respetando los filtros que tengas aplicados (bodega, estado, lote, cobro o búsqueda)." },
      { target: dt("pk-register"), title: "Registrar con el código", body: "Escribe solo el Código de Cliente (GS-1042 o 1042): el precio se calcula automáticamente según la tarifa general de la bodega (o puedes activar «Tarifa preferencial» para un precio especial). Si ya existía una pre-alerta, se completa." },
      { target: dt("pkg-lots"), title: "Mover lote completo en 1 clic", body: "Cuando varios paquetes comparten un mismo número de lote o consolidado, elige el lote aquí y cambia el estado de todos a la vez (En tránsito, En Venezuela o Entregado)." },
      { target: dt("pkg-filters"), title: "Buscar y filtrar", body: "Filtra por código de cliente, guía, tienda, lote o #orden, y combina filtros de estado, cobro (Por pagar / Comprobante / Pagado), tipo de envío, bodega y lote." },
      { target: dt("pkg-table"), title: "Cobros, sub-paquetes, etiquetas y borrado", body: "En cada fila puedes: ver el monto en su moneda y marcar/aprobar pago en 1 clic, pulsar «Editar» o «Subir» para cargar sub-paquetes con fotos, pulsar la impresora para abrir la etiqueta 4×6\", mover de estado (se envía correo automático al cliente) o eliminar un paquete creado por error." },
    ],
  }),
  t({
    id: "admin-settings",
    area: "admin",
    title: "Configurar tu negocio",
    description: "Logo, correos automáticos, tarifas por bodega, WhatsApp, almacenes, cuentas de pago y mensajes.",
    minutes: 3,
    startPath: "/admin/settings",
    pathMatch: "^/admin/settings$",
    steps: [
      { target: dt("set-logo"), title: "Logo de la marca", body: "Sube tu logo personalizado (fondos claros y opcionalmente una versión para fondos oscuros de Login/Registro) o restaura el original cuando quieras." },
      { target: dt("set-email"), title: "Correos automáticos a clientes", body: "Verifica aquí que el envío por Gmail esté activo y envía un correo de prueba. Cada vez que un paquete cambia de estado o apruebas un pago, el cliente recibe un aviso por correo automáticamente." },
      { target: dt("set-tariffs"), title: "Tarifas generales por bodega", body: "Configura la tarifa base de cada bodega en su moneda: Colombia en €/kg, China en $/CBM y Estados Unidos en $/ft³. Al registrar paquetes el precio se calcula solo sin conversiones." },
      { target: dt("set-business"), title: "Negocio y órdenes", body: "Nombre, lema, soporte y WhatsApp (lo usan los botones «Cotizar por WhatsApp»), prefijo base, comisión de compra, anticipo requerido y vigencia de la cotización." },
      { target: dt("set-origins"), title: "Bodegas / Países y prefijos", body: "Administra los países de origen (USA, China, Colombia u otros que agregues) y el prefijo de cliente por país (por ejemplo GS-CO- para Colombia)." },
      { target: dt("set-warehouses"), title: "Direcciones de los almacenes", body: "Escribe la dirección de cada almacén con {code} para que se inserte el código del cliente. Se muestra en «Datos de envío», con sus datos ya sustituidos." },
      { target: dt("set-payments"), title: "Cuentas para cobrar", body: "Zelle, Binance Pay, PayPal, Pago Móvil o transferencia. El cliente las ve directamente en su portal al pulsar «Ver métodos y subir comprobante»." },
      { target: dt("set-templates"), title: "Mensajes de WhatsApp", body: "Un mensaje por estado, con variables como {nombre}, {numero}, {estado} y {link}. Deben incluir {link}." },
    ],
  }),

  // ───────────────────────────── BODEGA ─────────────────────────────
  t({
    id: "wh-search",
    area: "warehouse",
    title: "Recibir un paquete: buscar al cliente",
    description: "Encuentra al cliente por código o cédula y revisa las pre-alertas por recibir.",
    minutes: 1,
    startPath: "/bodega",
    pathMatch: "^/bodega$",
    steps: [
      { target: dt("wh-search"), title: "Busca al cliente", body: "Escribe su código (GS-1042 o solo 1042) o su cédula. Si hay un único resultado, pulsa Enter para abrir su ficha y registrar el paquete." },
      { target: dt("wh-prealerts"), title: "Pre-alertas por recibir", body: "Aquí aparecen las compras que los clientes ya pre-alertaron desde su portal. Pulsa «Recibir →» para abrir ese tracking y marcarlo recibido con su peso y medidas finales." },
      { target: dt("wh-recent"), title: "Últimos paquetes recibidos", body: "Lo último que ya llegó a bodega, con su estado actual, para comprobar de un vistazo que nada se duplicó." },
    ],
  }),
  t({
    id: "wh-register",
    area: "warehouse",
    title: "Registrar el paquete recibido",
    description: "Guía, peso, medidas, tipo de envío y estado.",
    minutes: 1,
    pathMatch: "^/bodega/clientes/[^/]+$",
    hint: "Busca a un cliente en Bodega, abre su ficha y pulsa Ayuda → «Tutorial de esta pantalla».",
    steps: [
      { target: dt("wh-client"), title: "Ficha del cliente", body: "Código, cédula, teléfono y dirección. No se muestran datos financieros." },
      { target: dt("wh-form"), title: "Registrar el paquete", body: "Escanea o escribe la guía, vincúlala a una orden activa del cliente si corresponde, e indica origen, peso, largo × ancho × alto, tipo de envío y estado. Si el paquete estaba «Por recibir», se completa ese registro en vez de duplicarlo." },
      { target: dt("wh-table"), title: "Paquetes del cliente", body: "Abajo ves todo lo del cliente y puedes cambiar el estado con el selector de cada fila." },
    ],
  }),
  t({
    id: "wh-packages",
    area: "warehouse",
    title: "Lotes, etiquetas y estados en bodega",
    description: "Filtra paquetes, mueve lotes completos, imprime etiquetas 4×6\" y exporta el manifiesto.",
    minutes: 2,
    startPath: "/bodega/paquetes",
    pathMatch: "^/bodega/paquetes$",
    steps: [
      { target: dt("pkg-export"), title: "Exportar manifiesto CSV", body: "Descarga el listado operativo de paquetes en formato Excel (CSV) según los filtros activos." },
      { target: dt("pkg-lots"), title: "Mover lote completo", body: "Elige un lote consolidado y actualiza el estado de todos sus paquetes en un solo paso." },
      { target: dt("pkg-filters"), title: "Filtra", body: "Por guía, tienda, lote, código o nombre, y por estado (incluyendo «Por recibir» para pre-alertas), tipo de envío u origen." },
      { target: dt("pkg-table"), title: "Recibe, sube fotos o imprime etiqueta", body: "Pulsa «Recibir» en las pre-alertas, «Subir» para agregar sub-paquetes con fotos, el ícono de impresora para sacar la etiqueta térmica 4×6\" o marca varias casillas para avanzar estados en lote." },
    ],
  }),
];

export const getTours = (area: TourArea) => TOURS.filter((x) => x.area === area);
export const getTour = (id: string) => TOURS.find((x) => x.id === id);

/** Tutorial «de esta pantalla» según la ruta actual. */
export function tourForPath(tours: Tour[], pathname: string) {
  return tours.find((x) => x.pathMatch && new RegExp(x.pathMatch).test(pathname));
}
