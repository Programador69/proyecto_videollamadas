from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import uuid

app = FastAPI()

# agregamos la carpeta 'frontend' como archivos estáticos para que sean accesibles
app.mount("/static", StaticFiles(directory="frontend"), name="static")

# {room_id: {user_id: websocket}}
rooms: dict[str, dict[str, WebSocket]] = {}

@app.get("/")
async def index():
    return FileResponse("frontend/index.html")

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    await websocket.accept()
    user_id = str(uuid.uuid4())

# Si la sala no existe, la creamos y metemos al usuario
    if room_id not in rooms:
        rooms[room_id] = {}
    
    for peer_id, client in rooms[room_id].items():
        await client.send_json({"type": "new-peer", "peer_id": user_id})
    
    rooms[room_id][user_id] = websocket
    print(f"Usuario conectado a la sala {room_id}. Total de usuarios: {len(rooms[room_id])}")

    try:
        while True:
            data = await websocket.receive_json()

            # Reenviamos el mensaje al usuario objetivo
            target_id = data.get("target_id")
            if target_id and target_id in rooms[room_id]:
                data["sender_id"] = user_id
                await rooms[room_id][target_id].send_json(data)

    except WebSocketDisconnect:
        del rooms[room_id][user_id]
        for client in rooms[room_id].values():
            await client.send_json({"type": "peer-left", "peer_id": user_id})
        print(f"Usuario desconectado de la sala {room_id}. Total de usuarios: {len(rooms[room_id])}")