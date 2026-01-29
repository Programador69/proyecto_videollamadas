# 📹 WebRTC Video Chat con FastAPI y WebSockets

Este proyecto es una aplicación de videollamada multiple en tiempo real que permite a los usuarios conectarse a una sala virtual, compartir su cámara y micrófono, y comunicarse mediante una arquitectura **P2P (Peer-to-Peer)**.

## 🚀 Arquitectura del Sistema

El sistema utiliza una arquitectura de **señalización (Signaling)** para establecer la conexión:
1. **Servidor (FastAPI):** Actúa como intermediario para intercambiar metadatos de conexión.
2. **Cliente (WebRTC):** Una vez intercambiada la señal, el tráfico de video fluye directamente entre los navegadores de los usuarios.

---

## 🛠️ Explicación de Funciones Principales

### Backend (`main.py`)
El servidor gestiona la lógica de las salas y el enrutamiento de mensajes:
* **Gestión de Salas:** Utiliza un diccionario `rooms` para organizar los WebSockets por ID de sala.
* **`websocket_endpoint`:** Gestiona el ciclo de vida de la conexión, asigna un `uuid` único a cada usuario y notifica a los demás integrantes cuando alguien nuevo se une.
* **Relay de Mensajes:** Recibe datos (ofertas, respuestas y candidatos ICE) y los reenvía al usuario objetivo mediante su `target_id`.

### Frontend (`index.js`)
Lógica de comunicación en el cliente:
* **`iniciarVideollamada`:** Solicita acceso al hardware mediante `getUserMedia` y arranca la conexión al servidor de señalización.
* **`crearNuevaConexion`:** Configura el objeto `RTCPeerConnection`, añade los tracks de audio/video y define los eventos de negociación.
* **`socket.onmessage`:** Es el controlador de eventos que reacciona a los mensajes del servidor:
    * **`new-peer`**: Inicia la creación de una oferta para el nuevo integrante.
    * **`offer` / `answer`**: Establece las descripciones locales y remotas de la sesión.
    * **`iceCandidate`**: Gestiona la conectividad de red para atravesar firewalls.
* **`procesarCandidatosPendientes`:** Asegura que los candidatos de red no se pierdan si llegan antes de que la conexión esté lista.

---

## 🔧 Controles de Usuario
* **Micrófono/Cámara:** Permite habilitar o deshabilitar tracks individuales del stream local sin cortar la llamada.
* **Finalizar Llamada:** Cierra las conexiones `RTCPeerConnection`, detiene los sensores de la cámara y cierra el WebSocket.

---

## 📦 Instalación y Uso
1. Instala FastAPI y Uvicorn: `pip install fastapi uvicorn`.
2. Ejecuta el servidor: `uvicorn main:app --reload`.
3. Abre tu navegador en `http://localhost:8000`.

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