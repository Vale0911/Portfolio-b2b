// Datos técnicos del Flujo Principal (WF1 - Atención WhatsApp)
const NODES_DATA = {
  "webhook": {
    tag: "WEBHOOK · ENTRADA",
    latency: "~45 ms",
    title: "Webhook Meta + Verificación",
    desc: "Recibe eventos POST desde WhatsApp Cloud API (v19.0), valida el challenge de suscripción de Meta y responde HTTP 200 OK de forma inmediata para evitar reintentos duplicados.",
    nodes: "Webhook → Is Verification → Respond Challenge / Respond OK → If",
    rule: "Descarta notificaciones de estado (leído, entregado) y deja pasar únicamente mensajes válidos de texto o nota de voz."
  },
  "router-tipo": {
    tag: "SWITCH · CLASIFICACIÓN",
    latency: "~5 ms",
    title: "Router Tipo Mensaje",
    desc: "Inspecciona el payload entrante y bifurca automáticamente los mensajes de texto directo hacia el control de modo y los audios hacia el pipeline de transcripción.",
    nodes: "Router Tipo Mensaje (Switch v3.2)",
    rule: "Mantiene un contrato de datos unificado para que el agente IA procese ambos canales sin duplicar prompts."
  },
  "whisper": {
    tag: "GROQ AI · VOZ A TEXTO",
    latency: "~680 ms",
    title: "Pipeline Audio → Whisper Large v3",
    desc: "Consulta el endpoint de media de Graph API, descarga el binario del audio de WhatsApp, lo transcribe en español con Whisper v3 y lo normaliza como texto.",
    nodes: "Obtener URL Audio → Descargar Audio → Transcribir Groq → Normalizar Audio",
    rule: "Etiqueta el texto con [AUDIO TRANSCRITO] para que el modelo entienda que el cliente habló por nota de voz."
  },
  "modo-chat": {
    tag: "GUARD · GOBERNANZA",
    latency: "~190 ms",
    title: "Check_Modo_Chat (BOT / HUMANO)",
    desc: "Consulta en tiempo real el estado de la conversación antes de invocar al LLM. Si un asesor activó el modo Humano en la bandeja, el bot guarda silencio.",
    nodes: "Check_Modo_Chat → If1 (skip_bot)",
    rule: "Incluye fallback automático a modo BOT en caso de latencia externa para nunca dejar un cliente sin respuesta."
  },
  "prompt-precios": {
    tag: "JS + CACHE · DATOS EN VIVO",
    latency: "~120 ms (caché 5m)",
    title: "Precios en Vivo + Memoria Conversacional",
    desc: "Extrae precios por escala (Pyme, Mayorista, Distribuidor) y disponibilidad de inventario, y ensambla el historial de los últimos 20 turnos por teléfono.",
    nodes: "Code in JavaScript ($getWorkflowStaticData)",
    rule: "Escala automáticamente a tarifa Distribuidor cuando el cliente solicita más de 1.000 unidades o 3+ pacas."
  },
  "claude-parse": {
    tag: "CLAUDE · INFERENCIA",
    latency: "~1.1 s",
    title: "Inferencia Comercial + Parseo de Tags",
    desc: "Genera una respuesta natural orientada a cierre y extrae etiquetas estructuradas internas ([DATOS: ...] y acciones multimedia) sin exponerlas al cliente.",
    nodes: "HTTP Request (Claude Haiku 4.5) → Parsear Respuesta",
    rule: "Restringe a máximo 1 acción multimedia por turno para mantener una conversación limpia y humana."
  },
  "whatsapp-out": {
    tag: "WHATSAPP · SALIDA",
    latency: "~210 ms",
    title: "Guardar Historial + Enviar WhatsApp",
    desc: "Actualiza la ventana de contexto de la conversación y despacha el texto limpio al cliente a través de WhatsApp Cloud API.",
    nodes: "Guardar Historial → Enviar WhatsApp",
    rule: "Garantiza que el mensaje principal llegue antes que cualquier documento o catálogo adjunto."
  },
  "crm-actions": {
    tag: "PARALELO · CRM & MEDIA",
    latency: "~340 ms",
    title: "CRM Leads + Bitácora + Router Acciones",
    desc: "Ejecuta tres ramas simultáneas: actualiza la ficha del lead por teléfono, registra la conversación completa y envía catálogos, videos, documentos legales o QR de pago.",
    nodes: "Registrar Lead + Registrar Mensaje + Router Acciones → Enviar Archivo",
    rule: "Actualiza automáticamente la etapa del embudo (Interesado → Calificado → Cliente) con cada interacción."
  }
};

// Casos reales reconstruidos (datos sensibles anonimizados para portafolio público)
const CASES_DATA = {
  "cotizacion": {
    title: "Cotización mayorista instantánea en chat ($26.2M COP)",
    desc: "Un comprador industrial en Cúcuta solicita 10.000 unidades mensuales. El agente aplica tarifa por volumen, calcula subtotal, IVA (19%) y flete a destino en menos de 3 segundos.",
    kpis: [
      { value: "$26.236.900", label: "Total cotizado en un turno" },
      { value: "10.000 uds", label: "Flexipack 1.180 ml Blanco" }
    ],
    bullets: [
      "Detección automática de volumen recurrente (10.000 uds/mes) y aplicación de tarifa preferencial.",
      "Desglose transparente de precio unitario ($2.101), subtotal ($21.010.000), IVA ($3.991.900) y flete ($1.235.000).",
      "Pregunta directa de cierre para convertir la cotización en orden firme."
    ],
    chat: {
      peer: "Distribuidora N. de S.",
      sub: "Cúcuta · Cliente B2B Mayorista",
      initials: "ND",
      mode: "bot",
      statusBanner: "Cotización calculada con reglas de volumen y flete a Cúcuta",
      messages: [
        {
          type: "out",
          text: "¿Cuántas unidades exactas vas a pedir para esta orden y a qué ciudad despachamos? Con eso te doy el precio por unidad y la cotización completa.",
          time: "16:36 · BOT"
        },
        {
          type: "in",
          text: "10 mil mensual para Cúcuta N De . S",
          time: "16:37"
        },
        {
          type: "out",
          text: "Perfecto. 10 mil unidades mensuales del Flexipack 1.180 ml blanco para Cúcuta. Te armo la cotización:

• Flexipack 1.180 ml Blanco — 10.000 uds × $2.101 = $21.010.000
• Subtotal: $21.010.000
• IVA (19%): $3.991.900
• Flete a Cúcuta: $1.235.000
• TOTAL: $26.236.900

¿Confirmamos para crear el pedido?",
          time: "16:37 · BOT"
        }
      ]
    }
  },
  "alerta": {
    title: "Alerta de Lead Caliente & Creación de Orden",
    desc: "Cuando el sistema detecta un pedido de alto volumen o la confirmación de compra, dispara notificaciones estructuradas en Telegram con el resumen ejecutivo y el código de orden.",
    kpis: [
      { value: "SP-20260601", label: "Orden generada automáticamente" },
      { value: "Tiempo real", label: "Notificación a gerencia comercial" }
    ],
    bullets: [
      "Clasificación automática como 'Lead caliente — cliente con cantidad grande (10.000 und)'.",
      "Enlace directo a la bandeja operativa para supervisar o intervenir la conversación.",
      "Registro completo de facturación, ciudad de destino y estado de transporte."
    ],
    chat: {
      peer: "Alertas Comerciales B2B",
      sub: "Bot de Notificaciones · Telegram",
      initials: "AC",
      mode: "bot",
      statusBanner: "Lead calificado y pedido registrado en el sistema operativo",
      messages: [
        {
          type: "system-alert",
          text: "🔥 LEAD CALIENTE — Cliente con cantidad grande (10.000 und)

Empresa: Distribuidora N. de S. (Cúcuta)
Producto: 10.000 × Flexipack 1.180 ml Blanco
Total cotizado: $26.236.900 COP
Acción: Abrir bandeja operativa para seguimiento",
          time: "16:37 · ALERTA"
        },
        {
          type: "system-alert",
          text: "🛒 PEDIDO CREADO — SP-20260601-2146

Cliente: Representante Comercial · Cúcuta
Entrega: Domicilio urbano · Flete incluido en factura
Estado: Listo para verificación y despacho",
          time: "16:42 · ORDEN"
        }
      ]
    }
  },
  "handoff": {
    title: "Bandeja Híbrida: Control Bot ↔ Humano",
    desc: "El equipo comercial visualiza cada conversación en una interfaz web dedicada y puede alternar entre modo Bot y modo Humano con un clic sin interrumpir el hilo del cliente.",
    kpis: [
      { value: "1 clic", label: "Cambio de control Bot / Humano" },
      { value: "0 choques", label: "Bloqueo automático de respuestas IA" }
    ],
    bullets: [
      "El nodo Check_Modo_Chat verifica el estado antes de cada generación de Claude.",
      "Mientras el asesor humano escribe, el bot registra el historial sin responder encima.",
      "Al volver a modo Bot, la IA retoma el contexto actualizado de toda la conversación."
    ],
    chat: {
      peer: "Bandeja Operativa · Smart Packaging",
      sub: "Interfaz de Supervisión en Vivo",
      initials: "BO",
      mode: "human",
      statusBanner: "Modo HUMANO activo — El bot está pausado mientras el asesor escribe",
      messages: [
        {
          type: "in",
          text: "Necesito confirmar tiempos de despacho para la primera paca y factura electrónica a nombre de la distribuidora.",
          time: "16:39"
        },
        {
          type: "system-alert",
          text: "⚙️ Cambio de estado: BOT → HUMANO activado por asesor comercial.",
          time: "16:40 · SISTEMA"
        },
        {
          type: "out",
          text: "Hola, te saluda el equipo comercial. Ya dejamos separada la producción y emitimos la factura electrónica hoy mismo para despachar mañana a primera hora.",
          time: "16:41 · ASESOR"
        }
      ]
    }
  },
  "seguimiento": {
    title: "Seguimiento Reactivo & Cierre de Muestras",
    desc: "El sistema mantiene contexto entre sesiones, corrige objeciones con naturalidad y entrega datos bancarios o QR de pago únicamente cuando el cliente confirma.",
    kpis: [
      { value: "20 turnos", label: "Memoria activa por cliente" },
      { value: "Pago guiado", label: "Datos + QR + validación de soporte" }
    ],
    bullets: [
      "Manejo natural de aclaraciones del cliente sin respuestas robóticas ni repetitivas.",
      "Envío condicional de medios de pago y solicitud de comprobante para reservar lote.",
      "Reactivación segmentada por industria (alimentos, lácteos, salsas, postres)."
    ],
    chat: {
      peer: "Emprendimiento Alimentos",
      sub: "Prospecto · Kit de Muestras",
      initials: "EA",
      mode: "bot",
      statusBanner: "Pedido de kit generado y lote reservado pendiente de comprobante",
      messages: [
        {
          type: "in",
          text: "Hola, quiero pedir el kit de muestras para probar el sellado con salsas.",
          time: "17:35"
        },
        {
          type: "out",
          text: "Listo, acabo de crear tu pedido del kit de muestras. Te paso los datos para la transferencia:

Bancolombia · Cuenta de Ahorros
Titular: Smart Packaging Colombia

Cuando hagas la transferencia me mandas el comprobante por aquí y coordinamos el despacho. Te dejo el lote separado mientras me confirmas.",
          time: "17:36 · BOT"
        }
      ]
    }
  }
};

// Inicializar interacción del diagrama n8n
function initWorkflowDiagram() {
  const nodes = document.querySelectorAll(".wf-node");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const simulateBtn = document.getElementById("simulate-pulse");

  const inspTag = document.getElementById("insp-tag");
  const inspLatency = document.getElementById("insp-latency");
  const inspTitle = document.getElementById("insp-title");
  const inspDesc = document.getElementById("insp-desc");
  const inspNodes = document.getElementById("insp-nodes");
  const inspRule = document.getElementById("insp-rule");

  function selectNode(nodeKey) {
    const data = NODES_DATA[nodeKey];
    if (!data) return;

    nodes.forEach((n) => n.classList.toggle("active", n.dataset.node === nodeKey));
    inspTag.textContent = data.tag;
    inspLatency.textContent = data.latency;
    inspTitle.textContent = data.title;
    inspDesc.textContent = data.desc;
    inspNodes.textContent = data.nodes;
    inspRule.textContent = data.rule;
  }

  nodes.forEach((node) => {
    node.addEventListener("click", () => selectNode(node.dataset.node));
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const route = btn.dataset.route;
      filterBtns.forEach((b) => b.classList.toggle("active", b === btn));

      nodes.forEach((node) => {
        const routes = (node.dataset.routes || "").split(" ");
        node.classList.toggle("dimmed", !routes.includes(route));
      });
    });
  });

  if (simulateBtn) {
    simulateBtn.addEventListener("click", () => {
      const orderedKeys = [
        "webhook",
        "router-tipo",
        "whisper",
        "modo-chat",
        "prompt-precios",
        "claude-parse",
        "whatsapp-out",
        "crm-actions"
      ];

      // Reset filtros
      filterBtns.forEach((b) => b.classList.toggle("active", b.dataset.route === "all"));
      nodes.forEach((n) => n.classList.remove("dimmed", "pulse-step"));

      orderedKeys.forEach((key, idx) => {
        setTimeout(() => {
          nodes.forEach((n) => n.classList.remove("pulse-step"));
          const target = document.querySelector(`.wf-node[data-node="${key}"]`);
          if (target) {
            target.classList.add("pulse-step");
            selectNode(key);
          }
          if (idx === orderedKeys.length - 1) {
            setTimeout(() => {
              nodes.forEach((n) => n.classList.remove("pulse-step"));
            }, 900);
          }
        }, idx * 450);
      });
    });
  }
}

// Inicializar vitrina de conversaciones reconstruidas
function initCaseShowcase() {
  const tabs = document.querySelectorAll(".case-tab");
  const chatBox = document.getElementById("chat-showcase");
  const detailsBox = document.getElementById("case-details");

  function renderCase(caseKey) {
    const item = CASES_DATA[caseKey];
    if (!item) return;

    tabs.forEach((t) => t.classList.toggle("active", t.dataset.case === caseKey));

    const isHuman = item.chat.mode === "human";
    const messagesHtml = item.chat.messages
      .map((m) => {
        const formattedText = m.text.replace(/\n/g, "<br>");
        return `
          <div class="msg ${m.type}">
            <div>${formattedText}</div>
            <span class="msg-time">${m.time}</span>
          </div>
        `;
      })
      .join("");

    chatBox.innerHTML = `
      <div class="chat-topbar">
        <div class="chat-peer">
          <div class="avatar-circle">${item.chat.initials}</div>
          <div class="peer-meta">
            <strong>${item.chat.peer}</strong>
            <span>${item.chat.sub}</span>
          </div>
        </div>
        <div class="mode-switch-ui">
          <span class="mode-pill ${!isHuman ? "active-bot" : ""}">● Bot</span>
          <span class="mode-pill ${isHuman ? "active-human" : ""}">● Humano</span>
        </div>
      </div>
      <div class="chat-body">
        ${messagesHtml}
      </div>
      <div class="chat-banner-status">
        <span>${item.chat.statusBanner}</span>
      </div>
    `;

    const kpisHtml = item.kpis
      .map(
        (k) => `
        <div class="kpi-card">
          <strong>${k.value}</strong>
          <span>${k.label}</span>
        </div>
      `
      )
      .join("");

    const bulletsHtml = item.bullets.map((b) => `<li>${b}</li>`).join("");

    detailsBox.innerHTML = `
      <h3>${item.title}</h3>
      <p>${item.desc}</p>
      <div class="kpi-strip">${kpisHtml}</div>
      <ul class="bullet-list">${bulletsHtml}</ul>
    `;
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => renderCase(tab.dataset.case));
  });

  renderCase("cotizacion");
}

document.addEventListener("DOMContentLoaded", () => {
  initWorkflowDiagram();
  initCaseShowcase();
});
