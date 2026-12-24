import json, os, subprocess, numpy as np, soundfile as sf
from f5_tts.api import F5TTS

def sintetizar_voces(guion_path: str, proyecto_dir: str, serie_id: str = "", device: str = "cuda"):
    """Clona cada personaje usando el Voice Bank latino de la serie y sincroniza al milisegundo."""
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)

    catalogo_banco = {}
    banco_dir = ""
    if serie_id:
        banco_dir = os.path.abspath(os.path.join("voice_bank", serie_id))
        cat_path = os.path.join(banco_dir, "catalogo.json")
        if os.path.exists(cat_path):
            with open(cat_path, "r", encoding="utf-8") as f:
                catalogo_banco = json.load(f).get("personajes", {})

    print("[Fase 4] Cargando F5-TTS para clonación expresiva de anime...")
    f5 = F5TTS(device=device)
    _, sr = sf.read(guion["voces_orig"])

    for linea in guion["lineas"]:
        personaje = linea["personaje"]
        salida_final = os.path.join(proyecto_dir, linea["audio_generado"])
        crudo_wav = salida_final.replace(".wav", "_raw.wav")

        # Buscar referencia latina del personaje en el Voice Bank; si no, usar voz original
        actor_ref = catalogo_banco.get(personaje)
        if actor_ref and os.path.exists(os.path.join(banco_dir, actor_ref["archivo_wav"])):
            ref_audio = os.path.join(banco_dir, actor_ref["archivo_wav"])
            ref_text = actor_ref["texto_referencia"]
        else:
            ref_audio = os.path.join(proyecto_dir, guion["personajes"].get(personaje, {}).get("voz_ref", ""))
            ref_text = ""

        dur_objetivo = max(0.5, linea["fin"] - linea["inicio"])
        f5.infer(
            ref_file=ref_audio,
            ref_text=ref_text,
            gen_text=linea["texto_es"],
            file_wave=crudo_wav,
            speed=1.05
        )

        # Ajuste fino de duración para encajar con la pausa exacta
        dur_cruda = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", crudo_wav
        ]).strip())
        ratio = float(np.clip(dur_cruda / dur_objetivo, 0.90, 1.32))

        subprocess.run([
            "ffmpeg", "-y", "-i", crudo_wav,
            "-filter:a", f"atempo={ratio:.2f}",
            "-ar", str(sr), "-ac", "2", salida_final
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

        if os.path.exists(crudo_wav):
            os.remove(crudo_wav)

    print("[OK] Voces clonadas con emoción y sincronizadas.")
