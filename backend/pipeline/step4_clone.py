import json, os, subprocess, asyncio, numpy as np, soundfile as sf, librosa, edge_tts

VOCES_H = ["es-MX-JorgeNeural", "es-AR-TomasNeural", "es-CO-GonzaloNeural", "es-CL-LorenzoNeural"]
VOCES_M = ["es-MX-DaliaNeural", "es-AR-ElenaNeural", "es-CO-SalomeNeural", "es-CL-CatalinaNeural"]

def asignar_voces_personajes(guion: dict, proyecto_dir: str) -> dict:
    asignacion = {}
    idx_h, idx_m = 0, 0
    for speaker, info in guion["personajes"].items():
        ref_rel = info.get("voz_ref")
        ref_path = os.path.join(proyecto_dir, ref_rel) if ref_rel else ""
        es_mujer = False
        if ref_path and os.path.exists(ref_path):
            try:
                y, _ = librosa.load(ref_path, sr=16000)
                f0, _, _ = librosa.pyin(y, fmin=75, fmax=400)
                hz = np.nanmedian(f0)
                if not np.isnan(hz) and hz > 205:
                    es_mujer = True
            except Exception:
                pass
        if es_mujer:
            asignacion[speaker] = VOCES_M[idx_m % len(VOCES_M)]
            idx_m += 1
        else:
            asignacion[speaker] = VOCES_H[idx_h % len(VOCES_H)]
            idx_h += 1
    return asignacion

async def _generar_clip(texto: str, voz: str, salida_mp3: str):
    await edge_tts.Communicate(texto, voz).save(salida_mp3)

def sintetizar_voces(guion_path: str, proyecto_dir: str, device: str = "cuda"):
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)

    print("[Fase 4] Asignando reparto único por personaje y grabando líneas...")
    reparto = asignar_voces_personajes(guion, proyecto_dir)
    _, sr = sf.read(guion["voces_orig"])

    for linea in guion["lineas"]:
        personaje = linea["personaje"]
        voz_actor = reparto.get(personaje, "es-MX-JorgeNeural")
        salida_final = os.path.join(proyecto_dir, linea["audio_generado"])
        crudo_mp3 = salida_final.replace(".wav", "_raw.mp3")

        asyncio.run(_generar_clip(linea["texto_es"], voz_actor, crudo_mp3))

        dur_objetivo = max(0.5, linea["fin"] - linea["inicio"])
        dur_cruda = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", crudo_mp3
        ]).strip())
        ratio = float(np.clip(dur_cruda / dur_objetivo, 0.88, 1.38))

        subprocess.run([
            "ffmpeg", "-y", "-i", crudo_mp3,
            "-filter:a", f"atempo={ratio:.2f}",
            "-ar", str(sr), "-ac", "2", salida_final
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

        if os.path.exists(crudo_mp3):
            os.remove(crudo_mp3)

    print("[OK] Voces sintetizadas con reparto fijo por personaje.")
