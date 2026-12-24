import os, subprocess
from pathlib import Path

def separar_pistas(video_path: str, proyecto_dir: str) -> dict:
    os.makedirs(proyecto_dir, exist_ok=True)
    nombre_video = Path(video_path).stem
    print(f"[Fase 1] Separando pista M&E y voces para: {nombre_video}...")
    subprocess.run(["demucs", "--two-stems=vocals", "-o", proyecto_dir, video_path], check=True)
    ruta_stems = Path(proyecto_dir) / "htdemucs" / nombre_video
    return {
        "voces_wav": str(ruta_stems / "vocals.wav"),
        "musica_me_wav": str(ruta_stems / "no_vocals.wav")
    }
