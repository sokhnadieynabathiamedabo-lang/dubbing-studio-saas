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
from pipeline.voice_bank import crear_banco_voces

app = FastAPI(title="Dubbing Studio SaaS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

WORKSPACE_DIR = os.path.abspath("workspace")
VOICE_BANK_DIR = os.path.abspath("voice_bank")
os.makedirs(WORKSPACE_DIR, exist_ok=True)
os.makedirs(VOICE_BANK_DIR, exist_ok=True)

app.mount("/files", StaticFiles(directory=WORKSPACE_DIR), name="files")
app.mount("/bank_files", StaticFiles(directory=VOICE_BANK_DIR), name="bank_files")

class LineaUpdate(BaseModel):
    proyecto_id: str
    linea_id: int
    texto_es: str
    inicio: float
    fin: float
    personaje: str
    serie_id: str = ""

class CastingUpdate(BaseModel):
    serie_id: str
    nombres: dict

@app.get("/api/voice-bank")
def listar_bancos():
    bancos = []
    for serie_id in os.listdir(VOICE_BANK_DIR):
        cat_path = os.path.join(VOICE_BANK_DIR, serie_id, "catalogo.json")
        if os.path.exists(cat_path):
            with open(cat_path, "r", encoding="utf-8") as f:
                bancos.append(json.load(f))
    return {"bancos": bancos}

@app.post("/api/voice-bank/crear")
def api_crear_banco(
    video_latino: UploadFile = File(...),
    nombre_serie: str = Form(...),
    hf_token: str = Form(...),
    device: str = Form("cuda")
):
    serie_id = nombre_serie.lower().strip().replace(" ", "_")
    temp_dir = os.path.join(VOICE_BANK_DIR, serie_id)
    os.makedirs(temp_dir, exist_ok=True)
    video_path = os.path.join(temp_dir, video_latino.filename)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video_latino.file, buffer)
    return crear_banco_voces(video_path, nombre_serie, hf_token, device)

@app.post("/api/voice-bank/renombrar")
def api_renombrar_actores(data: CastingUpdate):
    cat_path = os.path.join(VOICE_BANK_DIR, data.serie_id, "catalogo.json")
    if not os.path.exists(cat_path):
        raise HTTPException(status_code=404, detail="Banco no encontrado")
    with open(cat_path, "r", encoding="utf-8") as f:
        catalogo = json.load(f)
    for spk, nuevo_nombre in data.nombres.items():
        if spk in catalogo["personajes"] and nuevo_nombre.strip():
            catalogo["personajes"][spk]["nombre_personaje"] = nuevo_nombre.strip()
    with open(cat_path, "w", encoding="utf-8") as f:
        json.dump(catalogo, f, ensure_ascii=False, indent=2)
    return catalogo

@app.post("/api/proyectos/crear")
def crear_proyecto(
    video: UploadFile = File(...),
    hf_token: str = Form(...),
    idioma_origen: str = Form("ja"),
    serie_id: str = Form(""),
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
    sintetizar_voces(guion_path, proyecto_dir, serie_id=serie_id, device=device)

    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    return {"proyecto_id": proyecto_id, "video_url": f"/files/{proyecto_id}/{video.filename}", "guion": guion}

@app.post("/api/lineas/actualizar")
def actualizar_linea(data: LineaUpdate, device: str = "cuda"):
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

    sintetizar_voces(guion_path, proyecto_dir, serie_id=data.serie_id, device=device)
    return {"status": "ok", "guion": guion}

@app.post("/api/proyectos/{proyecto_id}/exportar")
def exportar_video(proyecto_id: str, video_filename: str):
    proyecto_dir = os.path.join(WORKSPACE_DIR, proyecto_id)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    video_orig = os.path.join(proyecto_dir, video_filename)
    salida_mp4 = os.path.join(proyecto_dir, f"{proyecto_id}_doblado_latino.mp4")

    mezclar_y_exportar(guion_path, video_orig, proyecto_dir, salida_mp4)
    return {"download_url": f"/files/{proyecto_id}/{proyecto_id}_doblado_latino.mp4"}
