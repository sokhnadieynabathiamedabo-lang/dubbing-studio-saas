import json, os, subprocess, numpy as np, soundfile as sf

def mezclar_y_exportar(guion_path: str, video_original: str, proyecto_dir: str, salida_mp4: str):
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    print("[Fase 5] Mezclando M&E y voces con ducking...")
    mezcla, sr = sf.read(guion["pista_me"], dtype="float32")
    if mezcla.ndim == 1:
        mezcla = np.column_stack((mezcla, mezcla))
    mezcla *= 0.88

    for linea in guion["lineas"]:
        clip_path = os.path.join(proyecto_dir, linea["audio_generado"])
        if not os.path.exists(clip_path):
            continue
        clip_data, _ = sf.read(clip_path, dtype="float32")
        if clip_data.ndim == 1:
            clip_data = np.column_stack((clip_data, clip_data))
        ini_s = int(linea["inicio"] * sr)
        fin_s = min(ini_s + len(clip_data), len(mezcla))
        if fin_s > ini_s:
            mezcla[ini_s:fin_s] *= 0.62
            mezcla[ini_s:fin_s] += clip_data[:fin_s - ini_s] * 1.18

    mezcla = np.clip(mezcla, -1.0, 1.0)
    master_wav = os.path.join(proyecto_dir, "master_latino.wav")
    sf.write(master_wav, mezcla, sr)
    subprocess.run(["ffmpeg", "-y", "-i", video_original, "-i", master_wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", salida_mp4], check=True)
    print(f"[OK] Exportado en {salida_mp4}")
