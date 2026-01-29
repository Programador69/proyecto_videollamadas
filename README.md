# 📹 WebRTC Video Chat con FastAPI y WebSockets
Esta es una aplicación de videollamada en tiempo real que permite a múltiples usuarios conectarse a una "sala", compartir su cámara/micrófono y comunicarse directamente entre sí mediante la tecnología WebRTC.

## 🚀 Arquitectura del Proyecto
El proyecto se divide en dos partes fundamentales:

**Backend (Signaling Server)**: Construido con FastAPI. Su función no es transmitir el video, sino actuar como "intermediario" para que los navegadores intercambien información de conexión.

**Frontend (WebRTC Client)**: Construido con JavaScript vanilla. Se encarga de capturar el media (audio/video) y establecer las conexiones directas entre los usuarios.

## 🛠️ Tecnologías Utilizadas
**FastAPI**: Framework de Python de alto rendimiento para el backend.

**WebSockets**: Protocolo de comunicación bidireccional para el intercambio de señales.

**WebRTC (Web Real-Time Communication)**: API nativa del navegador para transmisión de datos, audio y video.

**STUN Server (Google)**: Utilizado para descubrir la dirección IP pública de los dispositivos y atravesar firewalls (NAT).

## 📂 Explicación del Código
### 1. Backend (main.py)
El servidor gestiona las salas y el enrutamiento de mensajes.

rooms: dict: Un diccionario que almacena las salas activas. Cada sala contiene un mapa de user_id y su respectivo objeto WebSocket.

app.mount("/static", ...): Sirve los archivos HTML/JS para que el navegador los pueda cargar.

websocket_endpoint:

Asignación de ID: Genera un uuid único para cada usuario que entra.

Notificación: Cuando alguien entra, envía un mensaje new-peer a todos los que ya estaban en la sala.

Relay de Mensajes: Cuando recibe un JSON con un target_id, busca al destinatario en la sala y le reenvía la oferta, respuesta o candidatos ICE.

Desconexión: Si un usuario cierra la pestaña, el servidor lo elimina de la sala y avisa a los demás (peer-left).

### 2. Frontend (index.js)
Aquí reside la lógica compleja de la negociación WebRTC.

iniciarVideollamada(): Solicita permisos al usuario mediante navigator.mediaDevices.getUserMedia y muestra el video propio en pantalla.

crearNuevaConexion(peer_id, crearOferta):

Crea un objeto RTCPeerConnection.

Añade los "tracks" (audio y video) locales a la conexión.

onnegotiationneeded: Si el usuario es quien inicia (el que acaba de llegar), crea una Oferta (SDP) y la envía por el WebSocket.

ontrack: Cuando llega el video de la otra persona, crea un elemento `<video>` dinámicamente.

onicecandidate: Envía al servidor los candidatos de red para que el otro par sepa cómo conectar.

socket.onmessage: El motor de estados que reacciona según el mensaje:

new-peer: Alguien entró, prepárate para conectar.

offer: Alguien quiere hablar conmigo, acepto y envío una answer.

iceCandidate: Información técnica sobre la ruta de conexión a través de internet.

procesarCandidatosPendientes(): Una función de seguridad que guarda los candidatos ICE si llegan antes de que la conexión esté lista para procesarlos.

## ⚙️ Funciones de Control
El cliente incluye controles de usuario básicos:

**alternarMicrofono() / alternarCamara()**: Activa o desactiva los tracks de media sin cerrar la conexión.

**finalizarLlamada()**: Detiene todos los sensores (cámara/micro), cierra el WebSocket, destruye las conexiones P2P y limpia la interfaz.

## 🏃 Cómo ejecutarlo
Instalar dependencias:

Bash
```bash
pip install fastapi uvicorn
```
**Estructura de carpetas**: Asegúrate de tener una carpeta llamada frontend con tu index.html y el archivo index.js.

Lanzar el servidor:

Bash
```bash
uvicorn main:app --reload
```
**Probar**: Abre `http://localhost:8000` en dos pestañas diferentes de tu navegador.

**Nota importante**: Para que el acceso a la cámara funcione en redes externas (no localhost), el sitio debe servirse bajo HTTPS por políticas de seguridad del navegador.

## 🌐 Configuración de Red (ICE Servers)

Para lograr que la conexión funcione a través de Internet y no solo en red local, el proyecto utiliza protocolos **ICE (Interactive Connectivity Establishment)**:

1. **STUN (Actual):** El código utiliza `stun:stun.l.google.com:19302`. Esto permite que los pares descubran su IP pública para conectarse directamente.
2. **TURN (Recomendado para Producción):** En redes donde un firewall bloquea la conexión P2P, es necesario un servidor TURN que actúe como repetidor.

### ¿Cómo añadir un servidor TURN?
Debes modificar el objeto `config` en `index.js`:

```javascript
const config = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        {
            urls: 'turn:tu-servidor-turn.com',
            username: 'usuario',
            credential: 'password'
        }
    ]
}