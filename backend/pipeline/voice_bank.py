import json, os, torch, soundfile as sf
from pyannote.audio import Pipeline
from faster_whisper import WhisperModel
import librosa
from pipeline.step1_separate import separar_pistas

def crear_banco_voces(video_latino_path: str, nombre_serie: str, hf_token: str, device: str = "cuda") -> dict:
    """Extrae muestras limpias de cada actor latino desde un episodio ya doblado."""
    serie_id = nombre_serie.lower().strip().replace(" ", "_")
    banco_dir = os.path.abspath(os.path.join("voice_bank", serie_id))
    os.makedirs(banco_dir, exist_ok=True)

    # 1. Separar voces latinas limpias de la música
    pistas = separar_pistas(video_latino_path, banco_dir)
    voces_wav = pistas["voces_wav"]

    # 2. Detectar turnos de cada actor en el episodio latino
    print(f"[VoiceBank] Analizando actores latinos para la serie: {nombre_serie}...")
    diarize_pipeline = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1", token=hf_token)
    if device == "cuda":
        diarize_pipeline.to(torch.device("cuda"))
    diarizacion = diarize_pipeline(voces_wav)
    anotacion = diarizacion.speaker_diarization if hasattr(diarizacion, "speaker_diarization") else diarizacion

    # 3. Transcribir la muestra elegida (F5-TTS necesita el texto exacto de la muestra de referencia)
    whisper = WhisperModel("medium", device=device, compute_type="float16" if device == "cuda" else "int8")
    audio_data, sr = sf.read(voces_wav)

    mejores_turnos = {}
    for turn, _, speaker in anotacion.itertracks(yield_label=True):
        dur = turn.end - turn.start
        if 4.0 <= dur <= 11.0:
            if dur > mejores_turnos.get(speaker, {}).get("dur", 0):
                mejores_turnos[speaker] = {"inicio": turn.start, "fin": turn.end, "dur": dur}

    personajes = {}
    for spk, datos in mejores_turnos.items():
        ref_filename = f"{spk}.wav"
        ref_path = os.path.join(banco_dir, ref_filename)
        sf.write(ref_path, audio_data[int(datos["inicio"] * sr):int(datos["fin"] * sr)], sr)

        # Transcribir qué dice exactamente el actor latino en esa muestra
        y_16k, _ = librosa.load(ref_path, sr=16000, mono=True)
        segs, _ = whisper.transcribe(y_16k, language="es", vad_filter=True)
        texto_ref = " ".join([s.text.strip() for s in segs]).strip()

        if len(texto_ref) > 5:
            personajes[spk] = {
                "nombre_personaje": spk,  # Luego el usuario lo renombra a "Ashito", "Togashi", etc.
                "archivo_wav": ref_filename,
                "texto_referencia": texto_ref
            }

    catalogo_path = os.path.join(banco_dir, "catalogo.json")
    catalogo = {"serie_id": serie_id, "nombre_serie": nombre_serie, "personajes": personajes}
    with open(catalogo_path, "w", encoding="utf-8") as f:
        json.dump(catalogo, f, ensure_ascii=False, indent=2)

    print(f"[OK] Banco de voces guardado en {catalogo_path} con {len(personajes)} actores.")
    return catalogo
