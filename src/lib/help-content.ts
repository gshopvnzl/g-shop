// Textos de las páginas de Ayuda (preguntas frecuentes y glosarios). Datos puros.

export type Faq = { q: string; a: string };

export const CLIENT_FAQ: Faq[] = [
  { q: "¿Qué es mi Código de Cliente?", a: "Es tu identificador único (por ejemplo GS-1042). Lo usamos para vincular todos tus pedidos y paquetes. Compártelo cada vez que nos escribas y úsalo en la dirección del almacén cuando te lo indiquemos." },
  { q: "¿Cómo pre-alerto un paquete?", a: "Pulsa «Pre-alertar paquete» en tu panel e ingresa el número de seguimiento, la cantidad de paquetes, la tienda (Shein, Amazon, AliExpress, Temu u otra), el almacén y el tipo de envío. El peso y las dimensiones son opcionales. Al guardarla verás una confirmación y aparecerá en «Mis pre-alertas»." },
  { q: "¿Cómo pido una cotización?", a: "Tienes dos opciones: «Cotizar por WhatsApp» abre un chat con un mensaje ya escrito con tu código; «Cotización detallada» te deja pegar los enlaces de tus productos, indicar cantidades y detalles, y envía todo ordenado por WhatsApp." },
  { q: "¿Qué significa cada estado de mi paquete?", a: "Por recibir: ya está comprado y esperamos que llegue a nuestro almacén. En bodega / aduana de origen (el texto dice USA o China según de dónde venga): llegó al almacén de origen. En tránsito: va camino a Venezuela. En Venezuela: ya llegó y está listo para retirar. Entregado: lo recibiste." },
  { q: "¿Por qué mi paquete no tiene peso ni medidas?", a: "Porque aún no ha llegado al almacén. Cuando lo recibimos lo pesamos y lo medimos, y esos datos aparecen en su tarjeta." },
  { q: "¿Cómo uso la dirección del almacén?", a: "Cuando tu agente de compras te lo indique, copia la dirección en «Datos de envío» (ya incluye tu código) y úsala en la tienda o con el vendedor. Después envíanos el número de tracking por WhatsApp." },
  { q: "¿Cómo consigo mi etiqueta de envío?", a: "Las etiquetas no se generan en la app: solicítalas por WhatsApp con el botón «Solicitar etiqueta por WhatsApp» que está junto a la dirección del almacén. Se abre un mensaje ya escrito con tu código y el almacén; solo tienes que enviarlo." },
  { q: "¿Cómo cambio mi dirección, teléfono o correo?", a: "Pulsa «Perfil y datos». Si cambias el correo te pediremos tu contraseña actual. La cédula y el código no se pueden editar desde ahí: escríbenos si hay un error." },
  { q: "¿Cómo cambio mi contraseña?", a: "En «Perfil y datos» abre la pestaña «Contraseña» (o pulsa el engranaje) y escribe la actual y la nueva." },
  { q: "¿Cómo veo los métodos de pago y subo mi comprobante?", a: "Cuando tus paquetes ya están en bodega verás el bloque verde con el monto total en su moneda (€ para Colombia, $ para el resto). Pulsa «Ver métodos y subir comprobante», revisa las cuentas disponibles, adjunta la imagen del pago y tu referencia. Cuando administración lo confirme verás «Pagado ✓» y recibirás un correo." },
  { q: "¿Puedo mover el botón flotante de Ayuda?", a: "Sí. Mantén presionado el botón «Ayuda» y arrástralo hacia cualquiera de los bordes de la pantalla; se fijará automáticamente donde menos te estorbe." },
  { q: "¿Cómo busco un paquete concreto?", a: "En «Consulta tu paquete aquí» filtra por estado, tipo de envío, medidas o peso, o busca por tracking, lote o nombre. También puedes pulsar un contador del resumen para ver solo ese estado." },
];

export const CLIENT_STATUS_HELP = [
  { label: "Por recibir", text: "Comprado; esperando que llegue al almacén." },
  { label: "En bodega / aduana de origen", text: "Recibido en el almacén de origen (USA, China u otro)." },
  { label: "En tránsito", text: "Va camino a Venezuela." },
  { label: "En Venezuela / Destino", text: "Ya llegó; listo para retirar." },
  { label: "Entregado", text: "Entregado al cliente." },
];

export const ADMIN_FAQ: Faq[] = [
  { q: "¿Cuál es el flujo normal de una orden?", a: "Creas la orden (Borrador) → la envías como cotización (Cotizado) → el cliente aprueba o rechaza productos desde su enlace → registras el pago o anticipo y pasas a Aprobado → compras y marcas cada producto → Comprado → En tránsito (con guía) → Entregado." },
  { q: "¿Por qué no me deja pasar una orden al siguiente estado?", a: "Hay reglas: Cotizado necesita productos activos; Aprobado exige el anticipo configurado en Ajustes; Comprado exige que todos los productos estén comprados (o «Sin stock»); Entregado exige saldo 0. Puedes «Forzar» escribiendo una nota; queda en la auditoría." },
  { q: "¿Puedo editar una orden ya cotizada?", a: "Solo en Borrador. Si necesitas cambiar algo, usa «Volver a borrador»: la cotización se invalida y los productos vuelven a «Pendiente»." },
  { q: "¿Cómo cobro en otra moneda?", a: "Al registrar el pago elige la moneda en que pagó el cliente e indica la tasa (cuántas unidades de la moneda de la orden vale 1 unidad de la moneda del pago). El saldo se descuenta ya convertido." },
  { q: "¿Cómo envío el seguimiento al cliente?", a: "En la ficha de la orden usa «Copiar enlace del portal» (sin contraseña) o «Enviar por WhatsApp», que arma el mensaje del estado actual con el enlace." },
  { q: "¿Cómo registro un paquete con el Código de Cliente?", a: "En Admin → Paquetes abre «Registrar paquete con el Código de Cliente», escribe el código (GS-1042 o 1042) y completa la guía, el peso y las medidas. Con el estado «Por recibir» el peso y las medidas son opcionales; al llegar, registra la misma guía y se completa." },
  { q: "¿Dónde veo las pre-alertas que hacen los clientes?", a: "En el panel Resumen aparecen tanto en «Requiere tu atención» (contador de pre-alertas por recibir) como en la tarjeta «Pre-alertas recientes». Al hacer clic en una pre-alerta o en «Ver todas» vas directo a Admin → Paquetes filtrado por «Por recibir»." },
  { q: "¿Cómo vinculo un paquete a una orden?", a: "Al registrar o editar el paquete, escribe el Código de Cliente: aparecen sus órdenes activas (cotizadas, aprobadas, compradas o en tránsito) con su #orden y un resumen de productos. Elígela y el cliente verá ese paquete en el seguimiento de su orden y como «Orden #N» en su portal. Es opcional: sin orden, el paquete queda independiente." },
  { q: "¿Qué cambia según el origen (USA, China u otro)?", a: "Solo el texto del paso 2: «En bodega / Aduana USA», «En aduana / China» o «En bodega / Aduana origen». El cliente ve el origen en cada paquete y puede filtrar por él. El origen por defecto del formulario se configura en Ajustes." },
  { q: "¿Cómo muevo un paquete a otro cliente?", a: "En la tabla de paquetes pulsa «Reasignar» en su fila y escribe el código del cliente correcto. Queda en el historial y en la auditoría." },
  { q: "¿Qué puede ver el personal de bodega?", a: "Solo /bodega: buscar clientes por código o cédula y registrar o actualizar paquetes. No ven órdenes, pagos ni notas internas. Los creas en Admin → Equipo." },
  { q: "¿Cómo configuro las direcciones de los almacenes?", a: "En Ajustes → «Direcciones de los almacenes». Escribe la dirección con {code} (y, si quieres, {name} o {phone}); el cliente la ve con sus datos ya sustituidos y un botón para copiarla." },
  { q: "¿Y las etiquetas de envío?", a: "No se generan en la app. El cliente las solicita por WhatsApp con un botón junto a la dirección (el mensaje ya incluye su código y el almacén) y tú se las envías por el chat." },
  { q: "¿Dónde veo los comprobantes de pago que suben los clientes desde el portal?", a: "Aparecen automáticamente en el Resumen («Requiere tu atención» y la tarjeta «Pagos del portal pendientes por confirmar»), en Admin → Pagos (sección «Pagos de paquetes / envíos») y en cada fila de Paquetes. Al confirmar un pago se marca Pagado y se envía correo automático al cliente." },
  { q: "¿Cómo cambio la contraseña de un cliente que la olvidó?", a: "Entra a Admin → Clientes, abre la ficha del cliente y usa la tarjeta «Acceso al portal · Cambiar clave» para asignarle una nueva contraseña segura." },
  { q: "¿Cómo imprimo la etiqueta de un paquete o exporto a Excel?", a: "En Admin → Paquetes (o Bodega → Paquetes) pulsa el ícono de impresora en cualquier fila para abrir la etiqueta lista para impresora térmica 4×6\" u hoja carta. Arriba a la derecha tienes «Exportar Excel (CSV)» para bajar el manifiesto con los filtros activos." },
  { q: "¿Cómo muevo todo un lote de paquetes a la vez?", a: "Cuando varios paquetes tienen el mismo número de lote, aparece la barra «Mover lote completo» en Paquetes: elige el lote, selecciona el nuevo estado y pulsa aplicar para moverlos todos en un clic." },
  { q: "¿Dónde cambio el prefijo del Código de Cliente?", a: "En Ajustes → Negocio y tarifas (para el prefijo base) o en Ajustes → Bodegas / Países (para prefijos específicos por país, como GS-CO-). Solo afecta a clientes nuevos; los códigos ya asignados no cambian." },
];

export const ORDER_FLOW_HELP = [
  { label: "Borrador", text: "Armas productos y tarifas. Todo es editable." },
  { label: "Cotizado", text: "El cliente revisa y aprueba o rechaza cada producto desde su enlace." },
  { label: "Aprobado", text: "Anticipo cobrado. Empiezas a comprar y marcas cada producto." },
  { label: "Comprado", text: "Todos los productos comprados (o sin stock)." },
  { label: "En tránsito", text: "Enviado; registra transportista y guía." },
  { label: "Entregado", text: "Saldo en 0. Fin del proceso." },
];
