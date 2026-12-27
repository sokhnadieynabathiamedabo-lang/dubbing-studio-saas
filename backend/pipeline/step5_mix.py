import json
import os
import subprocess
import zipfile

import numpy as np
import soundfile as sf


def mezclar_y_exportar(
    guion_path: str,
    video_original: str,
    proyecto_dir: str,
    salida: str,
    formato: str = "mp4",
    incluir_dual_audio: bool = False,
    volumen_me: float = 0.8,
    volumen_voces: float = 1.0,
):
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    print("[Fase 5] Mezclando M&E y voces...")
    musica, sr = sf.read(guion["pista_me"], dtype="float32")
    if musica.ndim == 1:
        musica = np.column_stack((musica, musica))
    musica *= volumen_me
    voces = np.zeros_like(musica)

    for linea in guion["lineas"]:
        clip_path = os.path.join(proyecto_dir, linea["audio_generado"])
        if not os.path.exists(clip_path):
            continue
        clip, _ = sf.read(clip_path, dtype="float32")
        if clip.ndim == 1:
            clip = np.column_stack((clip, clip))
        inicio = max(0, int(linea["inicio"] * sr))
        fin = min(inicio + len(clip), len(voces))
        if fin > inicio:
            voces[inicio:fin] += clip[:fin - inicio] * volumen_voces

    mezcla = musica.copy()
    for linea in guion["lineas"]:
        inicio = max(0, int(linea["inicio"] * sr))
        fin = min(int(linea["fin"] * sr), len(mezcla))
        if fin > inicio:
            mezcla[inicio:fin] *= 0.62
    mezcla += voces
    mezcla = np.clip(mezcla, -1.0, 1.0)

    if formato == "stems":
        me_path = os.path.join(proyecto_dir, "master_me.wav")
        voces_path = os.path.join(proyecto_dir, "master_voces.wav")
        sf.write(me_path, musica, sr)
        sf.write(voces_path, voces, sr)
        with zipfile.ZipFile(salida, "w", compression=zipfile.ZIP_DEFLATED) as archivo:
            archivo.write(voces_path, "voces_dobladas.wav")
            archivo.write(me_path, "musica_me.wav")
        return

    master_wav = os.path.join(proyecto_dir, "master_latino.wav")
    sf.write(master_wav, mezcla, sr)
    comando = [
        "ffmpeg", "-y", "-i", video_original, "-i", master_wav,
        "-map", "0:v:0",
    ]
    if formato == "mkv" and incluir_dual_audio:
        comando.extend(["-map", "0:a:0?", "-map", "1:a:0"])
    else:
        comando.extend(["-map", "1:a:0"])
    comando.extend(["-c:v", "copy", "-c:a", "aac", "-b:a", "192k", salida])
    subprocess.run(comando, check=True)
    print(f"[OK] Exportado en {salida}")
