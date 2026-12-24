import json, os, subprocess, numpy as np, soundfile as sf
from TTS.api import TTS

def sintetizar_voces(guion_path: str, proyecto_dir: str, device: str = "cuda"):
    os.environ["COQUI_TOS_AGREED"] = "1"
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    print("[Fase 4] Sintetizando voces clonadas por personaje...")
    tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)
    voces_orig, sr = sf.read(guion["voces_orig"])

    for linea in guion["lineas"]:
        personaje = linea["personaje"]
        salida_final = os.path.join(proyecto_dir, linea["audio_generado"])
        crudo_path = salida_final.replace(".wav", "_raw.wav")
        ref_rel = guion["personajes"].get(personaje, {}).get("voz_ref")
        if ref_rel and os.path.exists(os.path.join(proyecto_dir, ref_rel)):
            ref_wav = os.path.join(proyecto_dir, ref_rel)
        else:
            ref_wav = salida_final.replace(".wav", "_tmpref.wav")
            sf.write(ref_wav, voces_orig[int(linea["inicio"] * sr):int(min(len(voces_orig)/sr, linea["inicio"] + 4.0) * sr)], sr)

        tts.tts_to_file(text=linea["texto_es"], speaker_wav=ref_wav, language="es", file_path=crudo_path)
        dur_objetivo = max(0.5, linea["fin"] - linea["inicio"])
        dur_cruda = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", crudo_path]).strip())
        ratio = float(np.clip(dur_cruda / dur_objetivo, 0.88, 1.38))
        subprocess.run(["ffmpeg", "-y", "-i", crudo_path, "-filter:a", f"atempo={ratio:.2f}", "-ar", str(sr), "-ac", "2", salida_final], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        if os.path.exists(crudo_path):
            os.remove(crudo_path)
    print("[OK] Voces sintetizadas.")
