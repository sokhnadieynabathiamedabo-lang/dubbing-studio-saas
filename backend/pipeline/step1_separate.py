import os, subprocess
from pathlib import Path

def separar_pistas(video_path: str, proyecto_dir: str) -> dict:
    os.makedirs(proyecto_dir, exist_ok=True)
    nombre_video = Path(video_path).stem
    ruta_stems = Path(proyecto_dir) / "htdemucs" / nombre_video
    voces_out = ruta_stems / "vocals.wav"
    musica_out = ruta_stems / "no_vocals.wav"

    if not voces_out.exists():
        print(f"[Fase 1] Separando pista M&E y voces para: {nombre_video}...")
        wav_temp = os.path.join(proyecto_dir, f"{nombre_video}_input.wav")
        subprocess.run(["ffmpeg", "-y", "-i", video_path, "-ar", "44100", "-ac", "2", wav_temp], check=True)
        subprocess.run(["demucs", "--two-stems=vocals", "-o", proyecto_dir, wav_temp], check=True)
        os.rename(Path(proyecto_dir) / "htdemucs" / f"{nombre_video}_input", ruta_stems)

    return {
        "voces_wav": str(voces_out),
        "musica_me_wav": str(musica_out)
    }
