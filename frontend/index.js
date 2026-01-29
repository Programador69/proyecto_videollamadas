let streamLocal, conexionGlobal = {}, socket, candidatosPendientes = {};
const room_id = "sala-secreta-pruebas-1020"; // ID de la sala de videollamada

// Configuracion de servidores STUN gratuitos de Google -> Alternativa de pago seria servidores TURN
const config = {
    iceServers: [ {
        urls: 'stun:stun.l.google.com:19302'
    }]
}

const agregarVideo = (srcObject, id, local) => {
    const contenedorCamaras = document.getElementById('contenedorCamaras');
    const videoLocal = document.createElement('video');
    videoLocal.id = `video-${id}`;
    videoLocal.srcObject = srcObject;
    videoLocal.muted = local ? true : false; // Evitar eco
    videoLocal.autoplay = true;
    videoLocal.controls = true;
    videoLocal.playsInline = true;

    contenedorCamaras.appendChild(videoLocal);
}

const crearNuevaConexion = (peer_id, crearOferta) => {
    const pc = new RTCPeerConnection(config);
    conexionGlobal[peer_id] = pc;

    // Agregamos tracks locales a la conexion solo si ya tenemos el stream local
    if (streamLocal) {
        streamLocal.getTracks().forEach( track => {
            pc.addTrack(track, streamLocal);
        });
    }
    else {
        console.warn('Stream local no disponible porque la camara no esta iniciada.');
    }

    pc.ontrack = (Event) => {
        const videoExistente = document.getElementById(`video-${peer_id}`);
        if (!videoExistente) {
            agregarVideo(Event.streams[0], peer_id, false);
        }
    }

    if (crearOferta) {
        pc.onnegotiationneeded = async () => {
            const oferta = await pc.createOffer();
            await pc.setLocalDescription(oferta);
            socket.send(JSON.stringify({ offer: oferta, target_id: peer_id }));
        }
    }

    pc.onicecandidate = (Event) => {
        if (Event.candidate) {
            socket.send(JSON.stringify({ iceCandidate: Event.candidate, target_id: peer_id }));
        }
    }

    return pc;
}

const conectarAlSignaling = () => {
    const protocolo = window.location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${protocolo}://${window.location.host}/ws/${room_id}`);
    
    socket.onmessage = async (message) => {
        const data = JSON.parse(message.data);
    
        if (data.type === "new-peer") {
            crearNuevaConexion(data.peer_id, true);
        }
        else if (data.offer) {
            console.log('Oferta recibida, creando respuesta...');
    
            const pc = crearNuevaConexion(data.sender_id, false);
            await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
            const respuesta = await pc.createAnswer();
            await pc.setLocalDescription(respuesta);
            socket.send(JSON.stringify({ answer: respuesta, target_id: data.sender_id }));
    
            // Candidatos que llegaron antes de la oferta
            procesarCandidatosPendientes(data.sender_id);
        }
        else if (data.answer) {
            console.log('Respuesta recibida, estableciendo conexion...');
            const pc = conexionGlobal[data.sender_id];
            if (pc) {
                await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
            }
            
            procesarCandidatosPendientes(data.sender_id);
        }
        else if (data.iceCandidate) {
            // Solo agregamos candidatos si la conexion ya tiene una descripcion remota
            const pc = conexionGlobal[data.sender_id];
    
            if (pc && pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(data.iceCandidate));
            }
            else {
                if (!candidatosPendientes[data.sender_id]) {
                    candidatosPendientes[data.sender_id] = [];
                }
                candidatosPendientes[data.sender_id].push(data.iceCandidate);
            }
        }
    
        else if (data.type === "peer-left") {
            console.log(`El peer ${data.peer_id} ha salido de la sala.`);
            const video = document.getElementById(`video-${data.peer_id}`);
            if (video) video.remove();
    
            if (conexionGlobal[data.peer_id]) {
                conexionGlobal[data.peer_id].close();
                delete conexionGlobal[data.peer_id];
            }
        }
    };
}

const iniciarVideollamada = async () => {
    try {
        streamLocal = await navigator.mediaDevices.getUserMedia({ video: true, audio: true});
        agregarVideo(streamLocal, 'local', true);

        conectarAlSignaling();
    }
    catch (error) {
        console.error('Error al acceder a la cámara y el micrófono:', error);
        alert('No se pudo acceder a la cámara y el micrófono. Por favor, verifica los permisos.');
        return;
    }
}

const procesarCandidatosPendientes = (peer_id) => {
    const pc = conexionGlobal[peer_id];
    const lista = candidatosPendientes[peer_id];

    if (pc && lista) {
        console.log(`Procesando ${lista.length} candidatos pendientes para ${peer_id}`);
        while (lista.length > 0) {
            const candidato = lista.shift();
            pc.addIceCandidate(new RTCIceCandidate(candidato))
            .catch( e => console.error('Error al agregar candidato pendiente:', e) );
        }
    }
}

let micActivo = true, camaraActiva = true;

const alternarMicrofono = () => {
    if (!streamLocal) return;
    micActivo = !micActivo;
    streamLocal.getAudioTracks().forEach( track => track.enabled = micActivo );
    btnMicro.innerText = micActivo ? 'Apagar Microfono' : 'Encender Microfono';
}

const alternarCamara = () => {
    if (!streamLocal) return;
    camaraActiva = !camaraActiva;
    streamLocal.getVideoTracks().forEach( track => track.enabled = camaraActiva );
    btnCamara.innerText = camaraActiva ? 'Apagar Camara' : 'Encender Camara';
}

const finalizarLlamada = () => {
    console.log('Finalizando llamada y limpiando los recursos...');

    if (streamLocal) {
        streamLocal.getTracks().forEach( track => track.stop() );
        streamLocal = null;
    }

    Object.keys(conexionGlobal).forEach( peer_id => {
        conexionGlobal[peer_id].close();
        delete conexionGlobal[peer_id];
    });

    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.close();
    }

    const contenedorCamaras = document.getElementById('contenedorCamaras');
    contenedorCamaras ? contenedorCamaras.innerHTML = '' : null;

    location.reload();
}

const btnIniciarLlamada = document.getElementById('btnIniciarLlamada');
btnIniciarLlamada.addEventListener('click', iniciarVideollamada);

const btnMicro = document.getElementById('btnMicro');
const btnCamara = document.getElementById('btnCamara');
const btnFinalizar = document.getElementById('btnFinalizar');

btnMicro.addEventListener('click', alternarMicrofono);
btnCamara.addEventListener('click', alternarCamara);
btnFinalizar.addEventListener('click', finalizarLlamada);