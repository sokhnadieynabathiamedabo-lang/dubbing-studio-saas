import os, json, shutil
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from pipeline.step1_separate import separar_pistas
from pipeline.step2_diarize import analizar_y_diarizar
from pipeline.step3_adapt import adaptar_guion
from pipeline.step4_clone import sintetizar_voces
from pipeline.step5_mix import mezclar_y_exportar

app = FastAPI(title="Dubbing Studio SaaS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

WORKSPACE_DIR = os.path.abspath("workspace")
os.makedirs(WORKSPACE_DIR, exist_ok=True)
app.mount("/files", StaticFiles(directory=WORKSPACE_DIR), name="files")

class LineaUpdate(BaseModel):
    proyecto_id: str
    linea_id: int
    texto_es: str
    inicio: float
    fin: float
    personaje: str

@app.post("/api/proyectos/crear")
async def crear_proyecto(
    video: UploadFile = File(...),
    hf_token: str = Form(...),
    idioma_origen: str = Form("ja"),
    device: str = Form("cuda")
):
    proyecto_id = os.path.splitext(video.filename)[0].replace(" ", "_")
    proyecto_dir = os.path.join(WORKSPACE_DIR, proyecto_id)
    os.makedirs(proyecto_dir, exist_ok=True)
    
    video_path = os.path.join(proyecto_dir, video.filename)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    pistas = separar_pistas(video_path, proyecto_dir)
    guion_path = analizar_y_diarizar(
        pistas["voces_wav"], pistas["musica_me_wav"],
        proyecto_dir, hf_token, idioma_origen, device
    )
    adaptar_guion(guion_path, device=device)
    sintetizar_voces(guion_path, proyecto_dir, device=device)

    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    return {"proyecto_id": proyecto_id, "video_url": f"/files/{proyecto_id}/{video.filename}", "guion": guion}

@app.post("/api/lineas/actualizar")
async def actualizar_linea(data: LineaUpdate, device: str = "cuda"):
    proyecto_dir = os.path.join(WORKSPACE_DIR, data.proyecto_id)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    if not os.path.exists(guion_path):
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")

    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)

    for linea in guion["lineas"]:
        if linea["id"] == data.linea_id:
            linea["texto_es"] = data.texto_es
            linea["inicio"] = data.inicio
            linea["fin"] = data.fin
            linea["personaje"] = data.personaje
            break

    with open(guion_path, "w", encoding="utf-8") as f:
        json.dump(guion, f, ensure_ascii=False, indent=2)

    sintetizar_voces(guion_path, proyecto_dir, device=device)
    return {"status": "ok", "guion": guion}

@app.post("/api/proyectos/{proyecto_id}/exportar")
async def exportar_video(proyecto_id: str, video_filename: str):
    proyecto_dir = os.path.join(WORKSPACE_DIR, proyecto_id)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    video_orig = os.path.join(proyecto_dir, video_filename)
    salida_mp4 = os.path.join(proyecto_dir, f"{proyecto_id}_doblado_latino.mp4")

    mezclar_y_exportar(guion_path, video_orig, proyecto_dir, salida_mp4)
    return {"download_url": f"/files/{proyecto_id}/{proyecto_id}_doblado_latino.mp4"}
