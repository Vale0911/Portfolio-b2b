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
    window.location.href = `mailto:${value}`;
    notify('Abriendo tu aplicación de correo');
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

function initWorkflow() {
  const map = $('#workflow-map');
  if (!map) return;
  const groups = ['Entrada','Lógica','Multimedia','Motor comercial','Gobernanza','Persistencia','Salida','Alertas'];
  groups.forEach(group => {
    const items = workflowNodes.filter(node => node.group === group);
    if (!items.length) return;
    const section = document.createElement('section');
    section.className = 'node-group-block';
    const heading = document.createElement('h4'); heading.textContent = group;
    const grid = document.createElement('div'); grid.className = 'node-grid';
    items.forEach(node => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'diagram-node'; button.dataset.node = node.id;
      const kind = document.createElement('span'); kind.className = 'diagram-kind'; kind.textContent = node.kind;
      const name = document.createElement('strong'); name.textContent = node.name;
      button.append(kind, name);
      button.addEventListener('click', () => selectNode(node.id));
      grid.append(button);
    });
    section.append(heading, grid); map.append(section);
  });
  function selectNode(id) {
    const node = workflowNodes.find(item => item.id === id);
    if (!node) return;
    $$('.diagram-node', map).forEach(button => button.classList.toggle('selected', button.dataset.node === id));
    $('#node-kind').textContent = `${node.kind} / ${node.group}`;
    $('#node-title').textContent = node.name;
    $('#node-description').textContent = node.desc;
    $('#node-responsibility').textContent = node.responsibility;
    $('#node-decision').textContent = node.decision;
  }
  selectNode('webhook');
  const run = $('#run-flow');
  if (run) run.addEventListener('click', () => {
    if (run.dataset.running === 'true') return;
    run.dataset.running = 'true'; run.disabled = true; run.textContent = 'Recorriendo componentes…';
    const sequence = ['webhook','router','groq','mode','code','http','parse','send','lead','message','alert-if','notif-val'];
    let index = 0;
    const step = () => {
      selectNode(sequence[index]); index++;
      if (index < sequence.length) setTimeout(step, 430);
      else { run.dataset.running = 'false'; run.disabled = false; run.innerHTML = 'Repetir recorrido <span>↗</span>'; }
    };
    step();
  });
}
initWorkflow();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const targets = $$('.project-card,.principles,.tool-row,.evidence-card,.facts-grid');
  if ('IntersectionObserver' in window) {document.body.classList.add('motion-ready'); const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});targets.forEach(el=>{el.classList.add('reveal');observer.observe(el)});}
  $$('.portrait,.project-visual').forEach(el=>{el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;el.style.setProperty('--px',`${(x-.5)*12}px`);el.style.setProperty('--py',`${(y-.5)*12}px`);el.style.setProperty('--mx',`${x*100}%`);el.style.setProperty('--my',`${y*100}%`)});el.addEventListener('pointerleave',()=>['--px','--py','--mx','--my'].forEach(k=>el.style.removeProperty(k)));});
}
$$('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{const human=btn.dataset.mode==='human';$$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));$('#mode-status').textContent=human?'Modo Humano activo. El agente queda en pausa.':'El bot está respondiendo. Cambia a modo Humano para tomar el control.';$('#human-input').disabled=!human;$('#demo-send').disabled=!human;$('#human-input').placeholder=human?'Escribe un mensaje de prueba':'Activa modo Humano para escribir';}));
$('#demo-send')?.addEventListener('click',()=>{const input=$('#human-input');if(input.value.trim()){ $('#demo-output').textContent='Mensaje de prueba: '+input.value;input.value='';}});
