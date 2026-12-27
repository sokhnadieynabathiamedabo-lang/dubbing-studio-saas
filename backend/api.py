import json
import os
import re
import shutil
import subprocess
from datetime import date
from pathlib import Path
from urllib.parse import quote

import torch
from fastapi import BackgroundTasks, FastAPI, UploadFile, File, Form, HTTPException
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
    linea_id: str
    texto_destino: str
    inicio: float
    fin: float
    personaje: str
    emocion: str = "neutro"
    velocidad: float = 1.0
    serie_id: str | None = None

class CastingUpdate(BaseModel):
    serie_id: str
    nombres: dict[str, str]

class ExportRequest(BaseModel):
    formato: str = "mp4"
    incluir_dual_audio: bool = False
    volumen_me: float = 0.8
    volumen_voces: float = 1.0

def detectar_dispositivo() -> str:
    return "cuda" if torch.cuda.is_available() else "cpu"

def _project_dir(proyecto_id: str) -> str:
    if not proyecto_id or proyecto_id in {".", ".."} or Path(proyecto_id).name != proyecto_id:
        raise HTTPException(status_code=400, detail="ID de proyecto no válido")
    return os.path.join(WORKSPACE_DIR, proyecto_id)

def _voice_bank_dir(serie_id: str) -> str:
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", serie_id):
        raise HTTPException(status_code=400, detail="ID de banco no válido")
    return os.path.join(VOICE_BANK_DIR, serie_id)

def _metadata_path(proyecto_dir: str) -> str:
    return os.path.join(proyecto_dir, "proyecto.json")

def _read_metadata(proyecto_dir: str) -> dict:
    path = _metadata_path(proyecto_dir)
    if not os.path.exists(path):
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def _write_metadata(proyecto_dir: str, data: dict) -> None:
    with open(_metadata_path(proyecto_dir), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def _video_duration(video_path: str) -> float:
    try:
        result = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", video_path],
            check=True, capture_output=True, text=True
        )
        return max(0.0, float(result.stdout.strip()))
    except (OSError, subprocess.SubprocessError, ValueError):
        return 0.0

def _voice_bank_response(catalogo: dict) -> dict:
    serie_id = catalogo.get("serie_id", "")
    personajes = catalogo.get("personajes", {})
    return {
        "id": serie_id,
        "nombre_serie": catalogo.get("nombre_serie", serie_id),
        "idioma_destino": catalogo.get("idioma_destino", "es-419"),
        "creado": catalogo.get("creado", ""),
        "voces": [
            {
                "id": speaker,
                "nombre": datos.get("nombre_personaje", speaker),
                "genero": datos.get("genero", "X"),
                "edad": datos.get("edad", "Sin especificar"),
                "duracion": datos.get("duracion", 0),
                "transcripcion": datos.get("texto_referencia", ""),
                "audioUrl": f"/bank_files/{quote(serie_id)}/{quote(datos['archivo_wav'])}"
                if datos.get("archivo_wav") else None,
            }
            for speaker, datos in personajes.items()
        ],
    }

def _project_response(proyecto_id: str, proyecto_dir: str) -> dict:
    metadata = _read_metadata(proyecto_dir)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    guion = {}
    if os.path.exists(guion_path):
        with open(guion_path, "r", encoding="utf-8") as f:
            guion = json.load(f)

    video_filename = metadata.get("video_filename", "")
    video_path = os.path.join(proyecto_dir, video_filename) if video_filename else ""
    lineas = [
        {
            "id": str(linea.get("id", index + 1)),
            "inicio": linea.get("inicio", 0),
            "fin": linea.get("fin", 0),
            "personaje": linea.get("personaje", "SPEAKER_00"),
            "texto_original": linea.get("texto_original", ""),
            "texto_destino": linea.get("texto_es", ""),
            "emocion": linea.get("emocion", "neutro"),
            "velocidad": linea.get("velocidad", 1.0),
            "estado": "generado" if linea.get("audio_generado") else "pendiente",
        }
        for index, linea in enumerate(guion.get("lineas", []))
    ]
    speakers = [
        {
            "id": speaker_id,
            "nombre": datos.get("nombre", speaker_id),
            "vozBanco": None,
            "emocion": "neutro",
            "velocidad": 1.0,
            "volumen": 1.0,
        }
        for speaker_id, datos in guion.get("personajes", {}).items()
    ]
    duration = metadata.get("duracion", 0) or max((linea["fin"] for linea in lineas), default=0)
    return {
        "id": proyecto_id,
        "titulo": metadata.get("titulo", proyecto_id),
        "idioma_origen": metadata.get("idioma_origen", "ja"),
        "idioma_destino": metadata.get("idioma_destino", "es-419"),
        "serie_id": metadata.get("serie_id") or None,
        "estado": metadata.get("estado", "procesando"),
        "fase": metadata.get("fase", 0),
        "progreso": metadata.get("progreso", 0),
        "duracion": duration or (_video_duration(video_path) if video_path and os.path.exists(video_path) else 0),
        "videoUrl": f"/files/{quote(proyecto_id)}/{quote(video_filename)}" if video_filename else None,
        "subtituloNombre": metadata.get("subtitulo_filename"),
        "creado": metadata.get("creado", ""),
        "meVol": 0.8,
        "autoDucking": 6,
        "speakers": speakers,
        "lineas": lineas,
    }

def _procesar_proyecto(proyecto_id: str, hf_token: str, idioma_origen: str, device: str) -> None:
    proyecto_dir = _project_dir(proyecto_id)
    metadata = _read_metadata(proyecto_dir)
    video_path = os.path.join(proyecto_dir, metadata["video_filename"])
    try:
        metadata.update(estado="procesando", fase=1, progreso=5)
        _write_metadata(proyecto_dir, metadata)
        pistas = separar_pistas(video_path, proyecto_dir)
        metadata.update(fase=2, progreso=25)
        _write_metadata(proyecto_dir, metadata)
        guion_path = analizar_y_diarizar(
            pistas["voces_wav"], pistas["musica_me_wav"],
            proyecto_dir, hf_token, idioma_origen, device
        )
        metadata.update(fase=3, progreso=50)
        _write_metadata(proyecto_dir, metadata)
        adaptar_guion(guion_path, device=device)
        metadata.update(fase=4, progreso=70)
        _write_metadata(proyecto_dir, metadata)
        sintetizar_voces(guion_path, proyecto_dir, serie_id=metadata.get("serie_id") or "", device=device)
        metadata.update(fase=5, progreso=90)
        _write_metadata(proyecto_dir, metadata)
        with open(guion_path, "r", encoding="utf-8") as f:
            guion = json.load(f)
        metadata.update(
            estado="listo",
            progreso=100,
            duracion=metadata.get("duracion") or max(
                (linea.get("fin", 0) for linea in guion.get("lineas", [])),
                default=0
            ),
        )
        _write_metadata(proyecto_dir, metadata)
    except Exception as exc:
        metadata.update(estado="error", error=str(exc))
        _write_metadata(proyecto_dir, metadata)
        raise

@app.get("/api/proyectos")
def listar_proyectos():
    proyectos = []
    for proyecto_id in os.listdir(WORKSPACE_DIR):
        proyecto_dir = os.path.join(WORKSPACE_DIR, proyecto_id)
        if os.path.isdir(proyecto_dir) and os.path.exists(_metadata_path(proyecto_dir)):
            proyectos.append(_project_response(proyecto_id, proyecto_dir))
    return proyectos

@app.get("/api/proyectos/{proyecto_id}/estado")
def estado_proyecto(proyecto_id: str):
    proyecto_dir = _project_dir(proyecto_id)
    if not os.path.isdir(proyecto_dir):
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")
    return _project_response(proyecto_id, proyecto_dir)

@app.get("/api/voice-bank")
def listar_bancos():
    bancos = []
    for serie_id in os.listdir(VOICE_BANK_DIR):
        cat_path = os.path.join(VOICE_BANK_DIR, serie_id, "catalogo.json")
        if os.path.exists(cat_path):
            with open(cat_path, "r", encoding="utf-8") as f:
                bancos.append(_voice_bank_response(json.load(f)))
    return bancos

@app.post("/api/voice-bank/crear")
def api_crear_banco(
    video_latino: UploadFile = File(...),
    nombre_serie: str = Form(...),
    hf_token: str = Form(...),
    idioma_destino: str = Form("es-419")
):
    serie_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", nombre_serie.lower()).strip("_") or "serie"
    temp_dir = os.path.join(VOICE_BANK_DIR, serie_id)
    os.makedirs(temp_dir, exist_ok=True)
    video_path = os.path.join(temp_dir, os.path.basename(video_latino.filename))
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video_latino.file, buffer)
    try:
        catalogo = crear_banco_voces(
            video_path, nombre_serie, hf_token, detectar_dispositivo(), idioma_destino
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"serie_id": catalogo["serie_id"]}

@app.post("/api/voice-bank/renombrar")
def api_renombrar_actores(data: CastingUpdate):
    cat_path = os.path.join(_voice_bank_dir(data.serie_id), "catalogo.json")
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
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    hf_token: str = Form(...),
    idioma_origen: str = Form("ja"),
    idioma_destino: str = Form("es-419"),
    serie_id: str = Form(""),
    activar_lipsync_visual: bool = Form(False),
    srt_opcional: UploadFile | None = File(None)
):
    titulo = Path(video.filename).stem
    proyecto_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", titulo).strip("_") or "proyecto"
    if os.path.exists(os.path.join(WORKSPACE_DIR, proyecto_id)):
        proyecto_id = f"{proyecto_id}_{os.urandom(3).hex()}"
    proyecto_dir = os.path.join(WORKSPACE_DIR, proyecto_id)
    os.makedirs(proyecto_dir, exist_ok=True)
    video_filename = os.path.basename(video.filename)
    video_path = os.path.join(proyecto_dir, video_filename)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    subtitulo_filename = None
    if srt_opcional and srt_opcional.filename:
        subtitulo_filename = os.path.basename(srt_opcional.filename)
        with open(os.path.join(proyecto_dir, subtitulo_filename), "wb") as buffer:
            shutil.copyfileobj(srt_opcional.file, buffer)
    metadata = {
        "titulo": titulo,
        "video_filename": video_filename,
        "subtitulo_filename": subtitulo_filename,
        "idioma_origen": idioma_origen,
        "idioma_destino": idioma_destino,
        "serie_id": serie_id,
        "activar_lipsync_visual": activar_lipsync_visual,
        "estado": "procesando",
        "fase": 1,
        "progreso": 0,
        "creado": date.today().isoformat(),
        "duracion": _video_duration(video_path),
    }
    _write_metadata(proyecto_dir, metadata)
    background_tasks.add_task(_procesar_proyecto, proyecto_id, hf_token, idioma_origen, detectar_dispositivo())
    return {"proyecto_id": proyecto_id, "video_url": f"/files/{quote(proyecto_id)}/{quote(video_filename)}"}

@app.post("/api/lineas/actualizar")
def actualizar_linea(data: LineaUpdate):
    proyecto_dir = _project_dir(data.proyecto_id)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    if not os.path.exists(guion_path):
        raise HTTPException(status_code=404, detail="Proyecto no encontrado")

    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)

    linea_encontrada = False
    for linea in guion["lineas"]:
        if str(linea["id"]) == data.linea_id:
            linea["texto_es"] = data.texto_destino
            linea["inicio"] = data.inicio
            linea["fin"] = data.fin
            linea["personaje"] = data.personaje
            linea["emocion"] = data.emocion
            linea["velocidad"] = data.velocidad
            linea_encontrada = True
            break
    if not linea_encontrada:
        raise HTTPException(status_code=404, detail="Línea no encontrada")

    with open(guion_path, "w", encoding="utf-8") as f:
        json.dump(guion, f, ensure_ascii=False, indent=2)

    sintetizar_voces(
        guion_path, proyecto_dir, serie_id=data.serie_id or "", device=detectar_dispositivo()
    )
    return {"status": "ok", "guion": guion}

@app.post("/api/proyectos/{proyecto_id}/exportar")
def exportar_video(proyecto_id: str, data: ExportRequest):
    proyecto_dir = _project_dir(proyecto_id)
    guion_path = os.path.join(proyecto_dir, "guion.json")
    metadata = _read_metadata(proyecto_dir)
    video_orig = os.path.join(proyecto_dir, metadata.get("video_filename", ""))
    if not os.path.exists(guion_path) or not os.path.exists(video_orig):
        raise HTTPException(status_code=404, detail="Proyecto o archivos del proyecto no encontrados")
    extensiones = {"mp4": "mp4", "mkv": "mkv", "stems": "zip"}
    if data.formato not in extensiones:
        raise HTTPException(status_code=422, detail="Formato de exportación no válido")
    salida = os.path.join(proyecto_dir, f"{proyecto_id}_doblado_latino.{extensiones[data.formato]}")

    mezclar_y_exportar(
        guion_path, video_orig, proyecto_dir, salida,
        formato=data.formato,
        incluir_dual_audio=data.incluir_dual_audio,
        volumen_me=data.volumen_me,
        volumen_voces=data.volumen_voces,
    )
    return {"url": f"/files/{quote(proyecto_id)}/{quote(os.path.basename(salida))}"}

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
