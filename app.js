const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Navegación móvil y acciones globales
const menuToggle = $('.menu-toggle');
if (menuToggle) {
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(open));
    $('#main-nav')?.classList.toggle('open', open);
  });
  $$('#main-nav a').forEach(link => link.addEventListener('click', () => {
    menuToggle.setAttribute('aria-expanded', 'false');
    $('#main-nav')?.classList.remove('open');
  }));
}

const toast = $('.toast');
let toastTimer;
function notify(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}
$$('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const value = button.dataset.copy;
  try {
    await navigator.clipboard.writeText(value);
    notify('Correo copiado al portapapeles');
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    field.remove();
    button.focus();
    notify(copied ? 'Correo copiado al portapapeles' : 'Selecciona la dirección para copiarla manualmente');
  }
}));

// Arquitectura del workflow WF1: 30 nodos documentados en el export de n8n.
const workflowNodes = [
  {id:'webhook',name:'Webhook',kind:'ENTRADA',group:'Entrada',desc:'Recibe eventos entrantes de WhatsApp Cloud API y entrega el payload al flujo.',responsibility:'Punto de entrada de mensajes y eventos.',decision:'Separar el challenge de verificación de los eventos de mensajes.',nodes:'Webhook'},
  {id:'verify',name:'Is Verification',kind:'ENTRADA',group:'Entrada',desc:'Identifica si la llamada corresponde al proceso de verificación del webhook.',responsibility:'Distinguir verificación de tráfico operativo.',decision:'No procesar un challenge como si fuera un mensaje de cliente.',nodes:'Is Verification'},
  {id:'respond-challenge',name:'Respond Challenge',kind:'ENTRADA',group:'Entrada',desc:'Devuelve la respuesta solicitada por Meta durante la verificación de suscripción.',responsibility:'Completar el handshake del webhook.',decision:'Mantener la verificación como una ruta independiente.',nodes:'Respond Challenge'},
  {id:'respond-ok',name:'Respond OK',kind:'ENTRADA',group:'Entrada',desc:'Confirma la recepción del evento webhook.',responsibility:'Responder al canal de entrada.',decision:'Separar la confirmación HTTP del procesamiento posterior.',nodes:'Respond OK'},
  {id:'if',name:'If',kind:'LÓGICA',group:'Lógica',desc:'Evalúa las condiciones de entrada antes de continuar por la rama correspondiente.',responsibility:'Control de flujo condicional.',decision:'Usar condiciones explícitas para enrutar eventos.',nodes:'If'},
  {id:'router',name:'Router Tipo Mensaje',kind:'LÓGICA',group:'Lógica',desc:'Clasifica el tipo de mensaje recibido para dirigir texto y audio a sus respectivos procesos.',responsibility:'Enrutamiento por tipo de contenido.',decision:'Compartir el procesamiento comercial posterior sin duplicar el agente.',nodes:'Router Tipo Mensaje'},
  {id:'get-audio',name:'Obtener URL Audio',kind:'INTEGRACIÓN',group:'Multimedia',desc:'Solicita a la API de Meta la URL del archivo de audio entrante.',responsibility:'Resolver la ubicación del medio.',decision:'Obtener el recurso desde el identificador de media de WhatsApp.',nodes:'Obtener URL Audio'},
  {id:'download-audio',name:'Descargar Audio',kind:'INTEGRACIÓN',group:'Multimedia',desc:'Descarga el archivo de audio para entregarlo al servicio de transcripción.',responsibility:'Preparar el archivo de voz.',decision:'Separar recuperación del archivo y transcripción.',nodes:'Descargar Audio'},
  {id:'groq',name:'Transcribir Groq',kind:'IA',group:'Multimedia',desc:'Envía el audio al servicio de transcripción Groq con Whisper Large v3.',responsibility:'Convertir voz a texto.',decision:'Normalizar el audio como texto antes de entrar al flujo conversacional.',nodes:'Transcribir Groq'},
  {id:'normalize-audio',name:'Normalizar Audio',kind:'LÓGICA',group:'Multimedia',desc:'Adapta el resultado de la transcripción al formato de mensaje que consume el resto del flujo.',responsibility:'Unificar el contrato de entrada.',decision:'Tratar el texto transcrito como una entrada conversacional.',nodes:'Normalizar Audio'},
  {id:'mode',name:'Check_Modo_Chat',kind:'CONTROL',group:'Gobernanza',desc:'Consulta el modo de atención de la conversación antes de invocar al agente.',responsibility:'Respetar la decisión del equipo comercial.',decision:'Si el chat está en modo humano, el bot no debe responder.',nodes:'Check_Modo_Chat'},
  {id:'if1',name:'If1',kind:'CONTROL',group:'Gobernanza',desc:'Evalúa la condición de control para decidir si la automatización continúa o se detiene.',responsibility:'Aplicar el estado Bot/Humano.',decision:'Evitar que el bot y el asesor respondan simultáneamente.',nodes:'If1'},
  {id:'code',name:'Code in JavaScript',kind:'LÓGICA',group:'Motor comercial',desc:'Prepara datos y contexto de la conversación mediante lógica personalizada en JavaScript.',responsibility:'Preparar contexto para la generación.',decision:'Mantener reglas y transformación de datos fuera del prompt.',nodes:'Code in JavaScript'},
  {id:'http',name:'HTTP Request',kind:'INTEGRACIÓN',group:'Motor comercial',desc:'Realiza la solicitud al modelo de lenguaje mediante una integración HTTP.',responsibility:'Conectar el motor conversacional con el proveedor de IA.',decision:'Usar la respuesta del modelo como una parte del flujo, no como sustituto de la lógica operativa.',nodes:'HTTP Request'},
  {id:'parse',name:'Parsear Respuesta',kind:'LÓGICA',group:'Motor comercial',desc:'Interpreta la salida del modelo y separa el texto dirigido al cliente de los datos y acciones estructuradas.',responsibility:'Convertir salida generativa en instrucciones consumibles.',decision:'No exponer etiquetas internas ni acciones al cliente.',nodes:'Parsear Respuesta'},
  {id:'history',name:'Guardar Historial',kind:'DATOS',group:'Persistencia',desc:'Actualiza el historial conversacional utilizado para mantener continuidad entre turnos.',responsibility:'Persistencia del contexto conversacional.',decision:'Guardar el historial antes de continuar la respuesta.',nodes:'Guardar Historial'},
  {id:'send',name:'Enviar WhatsApp',kind:'INTEGRACIÓN',group:'Salida',desc:'Envía al cliente el texto limpio a través de WhatsApp Cloud API.',responsibility:'Entregar la respuesta en el canal original.',decision:'Separar el mensaje conversacional de los envíos de archivos.',nodes:'Enviar WhatsApp'},
  {id:'lead',name:'Registrar Lead',kind:'DATOS',group:'Persistencia',desc:'Registra o actualiza información del lead en Google Sheets.',responsibility:'Mantener datos comerciales estructurados.',decision:'Usar el teléfono y los datos extraídos para dar continuidad al registro.',nodes:'Registrar Lead'},
  {id:'message',name:'Registrar Mensaje',kind:'DATOS',group:'Persistencia',desc:'Registra información de los mensajes para conservar trazabilidad de la interacción.',responsibility:'Bitácora de actividad conversacional.',decision:'Separar la ficha del lead del registro de mensajes.',nodes:'Registrar Mensaje'},
  {id:'actions',name:'Router Acciones',kind:'LÓGICA',group:'Salida',desc:'Evalúa las acciones estructuradas de la respuesta para determinar si corresponde enviar un recurso.',responsibility:'Orquestar acciones comerciales adicionales.',decision:'Mantener los envíos multimedia bajo condiciones explícitas.',nodes:'Router Acciones'},
  {id:'send-file',name:'Enviar Archivo',kind:'INTEGRACIÓN',group:'Salida',desc:'Envía el recurso o archivo indicado por la lógica de acciones.',responsibility:'Distribución de materiales comerciales.',decision:'Desacoplar el envío de documentos de la respuesta de texto.',nodes:'Enviar Archivo'},
  {id:'extract-media',name:'Extract Media Info',kind:'LÓGICA',group:'Multimedia',desc:'Extrae los datos necesarios para procesar archivos multimedia recibidos.',responsibility:'Identificar el medio entrante.',decision:'Normalizar metadatos antes de recuperar el archivo.',nodes:'Extract Media Info'},
  {id:'get-media',name:'Obtener URL Media',kind:'INTEGRACIÓN',group:'Multimedia',desc:'Solicita a Meta la URL del recurso multimedia asociado al mensaje.',responsibility:'Resolver el recurso de origen.',decision:'Usar el identificador del medio para obtener su URL.',nodes:'Obtener URL Media'},
  {id:'download-media',name:'Descargar Media',kind:'INTEGRACIÓN',group:'Multimedia',desc:'Descarga el recurso multimedia desde la URL obtenida.',responsibility:'Recuperar el archivo original.',decision:'Separar la descarga de su almacenamiento posterior.',nodes:'Descargar Media'},
  {id:'drive',name:'Upload to Drive',kind:'INTEGRACIÓN',group:'Multimedia',desc:'Carga el archivo recuperado en Google Drive.',responsibility:'Almacenamiento de archivos.',decision:'Guardar el recurso fuera del payload del webhook.',nodes:'Upload to Drive'},
  {id:'payload',name:'Build Upload Payload',kind:'LÓGICA',group:'Multimedia',desc:'Construye la estructura de datos necesaria para continuar el procesamiento del archivo cargado.',responsibility:'Preparar la referencia del archivo.',decision:'Entregar un payload consistente a los siguientes pasos.',nodes:'Build Upload Payload'},
  {id:'alert-if',name:'If Alerta Jose',kind:'CONTROL',group:'Alertas',desc:'Evalúa una condición para determinar si corresponde activar la notificación al responsable comercial.',responsibility:'Filtrar alertas relevantes.',decision:'Evitar notificaciones indiscriminadas.',nodes:'If Alerta Jose'},
  {id:'notif-val',name:'Notif Val',kind:'INTEGRACIÓN',group:'Alertas',desc:'Envía una notificación a través de Telegram según las condiciones definidas en el flujo.',responsibility:'Aviso operativo al equipo.',decision:'Llevar oportunidades relevantes a un canal de seguimiento.',nodes:'Notif Val'},
  {id:'notif-jose',name:'Notif jose',kind:'INTEGRACIÓN',group:'Alertas',desc:'Envía otra notificación de Telegram al responsable configurado.',responsibility:'Distribuir alertas al equipo comercial.',decision:'Separar destinatarios según la regla de negocio.',nodes:'Notif jose'},
  {id:'human-log',name:'Registrar Mensaje Humano',kind:'DATOS',group:'Persistencia',desc:'Registra mensajes asociados a la intervención humana para conservar trazabilidad.',responsibility:'Incluir la actividad del asesor en el historial.',decision:'Mantener registro de la conversación incluso durante la atención manual.',nodes:'Registrar Mensaje Humano'}
];

const graphEdges = [["webhook", "verify"], ["verify", "respond-challenge"], ["verify", "respond-ok"], ["verify", "if"], ["if", "router"], ["router", "mode"], ["router", "get-audio"], ["router", "extract-media"], ["get-audio", "download-audio"], ["download-audio", "groq"], ["groq", "normalize-audio"], ["normalize-audio", "mode"], ["code", "http"], ["http", "parse"], ["parse", "history"], ["parse", "alert-if"], ["history", "send"], ["send", "lead"], ["send", "message"], ["send", "actions"], ["actions", "send-file"], ["mode", "if1"], ["if1", "human-log"], ["if1", "code"], ["extract-media", "get-media"], ["get-media", "download-media"], ["download-media", "payload"], ["drive", "respond-ok"], ["payload", "drive"], ["alert-if", "notif-val"], ["alert-if", "notif-jose"]];
const graphPositions = {"webhook": [0, 2], "verify": [1, 2], "respond-challenge": [2, 0], "respond-ok": [3, 0], "if": [2, 2], "router": [3, 2], "get-audio": [4, 3], "download-audio": [5, 3], "groq": [6, 3], "normalize-audio": [7, 3], "mode": [8, 2], "if1": [9, 2], "human-log": [10, 0], "code": [10, 2], "http": [11, 2], "parse": [12, 2], "history": [13, 2], "send": [14, 2], "lead": [15, 0], "message": [15, 1], "actions": [15, 2], "send-file": [16, 2], "alert-if": [13, 3], "notif-val": [14, 3], "notif-jose": [14, 4], "extract-media": [4, 5], "get-media": [5, 5], "download-media": [6, 5], "payload": [7, 5], "drive": [8, 5]};
function initWorkflow() {
 const map = $('#workflow-map'); if (!map) return;
 const W=17*200+24,H=6*106+32,NW=166,NH=70;
 map.innerHTML = `<div class="graph-toolbar"><div class="graph-routes"><label for="graph-route">Recorrido</label><select id="graph-route"><option value="text">Consulta de texto</option><option value="voice">Nota de voz</option><option value="media">Archivo multimedia</option><option value="human">Atención humana</option><option value="alert">Alerta comercial</option></select></div><div class="graph-controls"><button type="button" id="zoom-out" aria-label="Alejar">−</button><button type="button" id="zoom-in" aria-label="Acercar">+</button><button type="button" id="fit-graph">Ver todo</button><button type="button" id="reset-graph">Inicio</button><span id="zoom-label"></span></div></div><div class="graph-viewport" tabindex="0" aria-label="Mapa de nodos: desplázate horizontalmente o usa los controles de zoom"><div class="graph-space"><div class="graph-canvas"><svg class="graph-wires" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6" fill="#76958f"/></marker></defs></svg></div></div></div><p class="graph-hint">Arrastra el fondo o desplázate por el mapa. Selecciona cualquier nodo para consultar su función.</p>`;
 const viewport=$('.graph-viewport',map),space=$('.graph-space',map),canvas=$('.graph-canvas',map),svg=$('.graph-wires',map);
 canvas.style.width=W+'px';canvas.style.height=H+'px';
 const xy=id=>[24+graphPositions[id][0]*200,20+graphPositions[id][1]*106];
 graphEdges.forEach(([a,b])=>{const [x,y]=xy(a),[u,v]=xy(b);const sx=x+NW,sy=y+NH/2,ex=u,ey=v+NH/2;const path=document.createElementNS('http://www.w3.org/2000/svg','path');let d;if(ex>sx){let m=(sx+ex)/2;d=`M ${sx} ${sy} C ${m} ${sy}, ${m} ${ey}, ${ex} ${ey}`;}else{d=`M ${sx} ${sy} L ${sx+15} ${sy} L ${sx+15} ${H-10} L ${ex-12} ${H-10} L ${ex-12} ${ey} L ${ex} ${ey}`;}path.setAttribute('d',d);path.setAttribute('marker-end','url(#arrow)');path.dataset.from=a;path.dataset.to=b;svg.append(path);});
 workflowNodes.forEach(node=>{const [x,y]=xy(node.id),button=document.createElement('button');button.type='button';button.className='diagram-node graph-node';button.dataset.node=node.id;button.dataset.kind=node.kind;button.style.left=x+'px';button.style.top=y+'px';const kind=document.createElement('span');kind.className='diagram-kind';kind.textContent=node.kind;const name=document.createElement('strong');name.textContent=node.name;button.append(kind,name);canvas.append(button);});
 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 const wires = new Map($$('path[data-from]', svg).map(path => [
   `${path.dataset.from}:${path.dataset.to}`, path
 ]));
 const pulse = document.createElementNS(svg.namespaceURI, 'circle');
 pulse.classList.add('graph-pulse');
 pulse.setAttribute('r', '5');
 pulse.style.display = 'none';
 svg.append(pulse);

 let scale = 1;
 function zoom(next, center = true, overview = false) {
   const x = (viewport.scrollLeft + viewport.clientWidth / 2) / scale;
   const y = (viewport.scrollTop + viewport.clientHeight / 2) / scale;
   scale = Math.max(.06, Math.min(1.5, next));
   space.style.width = W * scale + 'px';
   space.style.height = H * scale + 'px';
   canvas.style.transform = `scale(${scale})`;
   viewport.style.setProperty('--overview-height', overview ? Math.max(150, Math.ceil(H * scale) + 4) + 'px' : '');
   $('#zoom-label').textContent = Math.round(scale * 100) + '%';
   if (center) viewport.scrollTo(x * scale - viewport.clientWidth / 2, y * scale - viewport.clientHeight / 2);
 }

 function selectNode(id, follow = false, highlightNeighbors = true, smooth = false) {
   const node = workflowNodes.find(item => item.id === id);
   for (const button of $$('.graph-node', map)) {
     const selected = button.dataset.node === id;
     button.classList.toggle('selected', selected);
     button.setAttribute('aria-pressed', String(selected));
   }
   if (highlightNeighbors) {
     for (const path of wires.values()) {
       path.classList.toggle('active-edge', path.dataset.from === id || path.dataset.to === id);
     }
   }
   $('#node-kind').textContent = `${node.kind} / ${node.group}`;
   $('#node-title').textContent = node.name;
   $('#node-description').textContent = node.desc;
   $('#node-responsibility').textContent = node.responsibility;
   $('#node-decision').textContent = node.decision;
   if (follow) {
     const [x, y] = xy(id);
     viewport.scrollTo({
       left: (x + NW / 2) * scale - viewport.clientWidth / 2,
       top: (y + NH / 2) * scale - viewport.clientHeight / 2,
       behavior: smooth ? 'smooth' : 'auto'
     });
   }
 }

 $('#zoom-out').onclick = () => zoom(scale / 1.25);
 $('#zoom-in').onclick = () => zoom(scale * 1.25);
 $('#fit-graph').onclick = () => {
   zoom(Math.min((viewport.clientWidth - 4) / W, (viewport.clientHeight - 4) / H), false, true);
   viewport.scrollTo(0, 0);
 };
 $('#reset-graph').onclick = () => {
   stop();
   zoom(1, false);
   viewport.scrollTo(0, 0);
   selectNode('webhook');
 };
 let drag;
 viewport.addEventListener('pointerdown', event => {
   if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return;
   drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
   viewport.setPointerCapture(event.pointerId);
   viewport.classList.add('dragging');
 });
 viewport.addEventListener('pointermove', event => {
   if (!drag) return;
   viewport.scrollLeft = drag.left + drag.x - event.clientX;
   viewport.scrollTop = drag.top + drag.y - event.clientY;
 });
 for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
   viewport.addEventListener(event, () => {
     drag = null;
     viewport.classList.remove('dragging');
   });
 }

 const entry = ['webhook', 'verify', 'if', 'router'];
 const agent = ['mode', 'if1', 'code', 'http', 'parse'];
 const routes = {
   text: [...entry, ...agent, 'history', 'send', 'lead'],
   voice: [...entry, 'get-audio', 'download-audio', 'groq', 'normalize-audio', ...agent, 'history', 'send', 'message'],
   media: [...entry, 'extract-media', 'get-media', 'download-media', 'payload', 'drive', 'respond-ok'],
   human: [...entry, 'mode', 'if1', 'human-log'],
   alert: [...entry, ...agent, 'alert-if', 'notif-val']
 };
 const run = $('#run-flow');
 const routeSelect = $('#graph-route');
 const controls = $('.graph-routes', map);
 controls.append(run);
 const status = document.createElement('p');
 status.className = 'graph-hint';
 status.setAttribute('role', 'status');
 $('.graph-hint', map).after(status);
 let frame = 0;
 let playing = false;

 function stop(message = '') {
   cancelAnimationFrame(frame);
   playing = false;
   pulse.style.display = 'none';
   run.textContent = 'Ejecutar recorrido';
   status.textContent = message;
 }

 function showRoute() {
   const route = routes[routeSelect.value];
   const segments = route.slice(1).map((id, index) => wires.get(`${route[index]}:${id}`));
   for (const path of wires.values()) path.classList.toggle('active-edge', segments.includes(path));
   if (motion.matches) {
     $('#fit-graph').click();
     selectNode(route.at(-1), false, false);
     stop('Ruta resaltada en el mapa.');
     return;
   }
   if (scale < .55) zoom(.75, false);
   playing = true;
   run.textContent = 'Detener recorrido';
   let step = 0;
   let started = performance.now();
   let length = segments[0].getTotalLength();
   const follow = index => selectNode(route[index], true, false, true);
   follow(0);
   pulse.style.display = '';
     function animate(now) {
     if (motion.matches) {
       showRoute();
       return;
     }
     const progress = Math.min(1, (now - started) / 640);
     const point = segments[step].getPointAtLength(length * progress);
     pulse.setAttribute('cx', point.x);
     pulse.setAttribute('cy', point.y);
     if (progress === 1) {
       follow(++step);
       if (step === segments.length) {
         stop('Recorrido completado.');
         run.textContent = 'Repetir recorrido';
         return;
       }
       started = now;
       length = segments[step].getTotalLength();
     }
     frame = requestAnimationFrame(animate);
   }
   frame = requestAnimationFrame(animate);
 }

 run.onclick = () => playing ? stop('Recorrido detenido.') : showRoute();
 routeSelect.onchange = () => stop();
 for (const button of $$('.graph-node', map)) {
   button.addEventListener('click', () => {
     if (playing) stop('Recorrido detenido.');
     selectNode(button.dataset.node);
   });
 }
 zoom(1);selectNode('webhook');
}
initWorkflow();
$$('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{const human=btn.dataset.mode==='human';$$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));$('#mode-status').textContent=human?'Modo Humano activo. El agente queda en pausa.':'El bot está respondiendo. Cambia a modo Humano para tomar el control.';$('#human-input').disabled=!human;$('#demo-send').disabled=!human;$('#human-input').placeholder=human?'Escribe un mensaje de prueba':'Activa modo Humano para escribir';}));
$('#demo-send')?.addEventListener('click',()=>{const input=$('#human-input');if(input.value.trim()){ $('#demo-output').textContent='Mensaje de prueba: '+input.value;input.value='';}});

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(pointer: fine)');
const hero = $('.intro');
const network = $('.hero-network');

function setupNetwork() {
  if (!network || !hero) return;
  const context = network.getContext('2d');
  if (!context) return;
  let points = [];
  let width;
  let height;
  let frame;
  let pointer = null;

  function draw() {
    frame = null;
    context.clearRect(0, 0, width, height);
    const positions = points.map(({ x, y }) => {
      const distance = pointer ? Math.hypot(x - pointer.x, y - pointer.y) : Infinity;
      const force = Math.max(0, 1 - distance / 210) * .17;
      return force ? { x: x - (pointer.x - x) * force, y: y - (pointer.y - y) * force } : { x, y };
    });
    positions.forEach(({ x, y }, index) => {
      const neighbors = [positions[index + 1], positions[index + 10]];
      for (const other of neighbors) {
        if (!other || Math.hypot(other.x - x, other.y - y) > 175) continue;
        context.strokeStyle = 'rgba(104,237,178,.13)';
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(other.x, other.y);
        context.stroke();
      }
      context.fillStyle = index % 7 === 0 ? 'rgba(104,237,178,.52)' : 'rgba(104,237,178,.22)';
      context.beginPath();
      context.arc(x, y, index % 7 === 0 ? 2 : 1.15, 0, Math.PI * 2);
      context.fill();
    });
  }
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function resize() {
    ({ width, height } = network.getBoundingClientRect());
    const ratio = Math.min(2, devicePixelRatio || 1);
    network.width = Math.round(width * ratio);
    network.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rows = Math.max(5, Math.ceil(height / 86));
    points = Array.from({ length: rows * 10 }, (_, index) => ({
      x: (index % 10 + .5) * width / 10 + Math.sin(index * 4.1) * 14,
      y: (Math.floor(index / 10) + .5) * height / rows + Math.cos(index * 1.7) * 19
    }));
    requestDraw();
  }
  new ResizeObserver(resize).observe(network);
  hero.addEventListener('pointermove', event => {
    if (!finePointer.matches || motionPreference.matches) return;
    const rect = hero.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    requestDraw();
  });
  function reset() {
    pointer = null;
    requestDraw();
  }
  hero.addEventListener('pointerleave', reset);
  motionPreference.addEventListener('change', reset);
}
setupNetwork();

const interactiveCards = $$('.spotlight,.evidence-card,.capability-list article');
for (const card of interactiveCards) {
  card.addEventListener('pointermove', event => {
    if (!finePointer.matches || motionPreference.matches) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  });
  card.addEventListener('pointerleave', () => card.style.removeProperty('--spot-x'));
}
motionPreference.addEventListener('change', () => {
  for (const card of interactiveCards) card.style.removeProperty('--spot-x');
});

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  const animations = gsap.matchMedia();
  animations.add('(prefers-reduced-motion: no-preference)', () => {
    if (hero) {
      gsap.from('.hero-text > *, .portrait', { y: 18, opacity: 0, duration: .65, stagger: .075, ease: 'power2.out', clearProps: 'transform,opacity' });
      gsap.to('.portrait img', {
        yPercent: 2,
        ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
      });
    }
    for (const group of $$('.showcase,.pillars,.tool-row > div,.facts-grid,.capability-list,.evidence-grid')) {
      gsap.from([...group.children], {
        opacity: .22, y: 19, duration: .52, stagger: .065, ease: 'power2.out', clearProps: 'transform,opacity',
        scrollTrigger: { trigger: group, start: 'top 93%', once: true }
      });
    }
  });
  animations.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const listeners = $$('.magnetic').map(button => {
      const x = gsap.quickTo(button, 'x', { duration: .32, ease: 'power3.out' });
      const y = gsap.quickTo(button, 'y', { duration: .32, ease: 'power3.out' });
      const move = event => {
        const rect = button.getBoundingClientRect();
        x((event.clientX - rect.left - rect.width / 2) * .16);
        y((event.clientY - rect.top - rect.height / 2) * .24);
      };
      const reset = () => { x(0); y(0); };
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerleave', reset);
      return { button, move, reset };
    });
    return () => {
      for (const { button, move, reset } of listeners) {
        button.removeEventListener('pointermove', move);
        button.removeEventListener('pointerleave', reset);
        gsap.set(button, { clearProps: 'transform' });
      }
    };
  });
}
