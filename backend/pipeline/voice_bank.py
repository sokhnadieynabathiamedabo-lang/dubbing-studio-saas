import json
import os
import re
from datetime import date

import librosa
import soundfile as sf
import torch
from faster_whisper import WhisperModel
from pyannote.audio import Pipeline

from pipeline.step1_separate import separar_pistas


def _clean_intervals(start: float, end: float, speaker: str, turns: list[tuple[float, float, str]]) -> list[tuple[float, float]]:
    intervals = [(start, end)]
    for other_start, other_end, other_speaker in turns:
        if other_speaker == speaker:
            continue
        remaining = []
        for interval_start, interval_end in intervals:
            if other_end <= interval_start or other_start >= interval_end:
                remaining.append((interval_start, interval_end))
                continue
            if other_start > interval_start:
                remaining.append((interval_start, other_start))
            if other_end < interval_end:
                remaining.append((other_end, interval_end))
        intervals = remaining
    return intervals


def crear_banco_voces(
    video_latino_path: str,
    nombre_serie: str,
    hf_token: str,
    device: str | None = None,
    idioma_destino: str = "es-419",
) -> dict:
    """Extrae muestras de voz aisladas por hablante, ignorando los primeros 150 segundos."""
    device = device or ("cuda" if torch.cuda.is_available() else "cpu")
    serie_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", nombre_serie.lower()).strip("_") or "serie"
    banco_dir = os.path.abspath(os.path.join("voice_bank", serie_id))
    os.makedirs(banco_dir, exist_ok=True)

    pistas = separar_pistas(video_latino_path, banco_dir)
    voces_wav = pistas["voces_wav"]
    audio_data, sr = sf.read(voces_wav)
    apertura = 150
    apertura_muestras = int(apertura * sr)
    if len(audio_data) <= apertura_muestras:
        raise ValueError("El episodio debe durar más de 150 segundos para omitir la apertura.")

    audio_sin_apertura = os.path.join(banco_dir, "voces_sin_apertura.wav")
    sf.write(audio_sin_apertura, audio_data[apertura_muestras:], sr)
    try:
        print(f"[VoiceBank] Diarizando voces de {nombre_serie} desde el segundo {apertura}...")
        diarize_pipeline = Pipeline.from_pretrained(
            "pyannote/speaker-diarization-3.1", token=hf_token
        )
        if device == "cuda":
            diarize_pipeline.to(torch.device("cuda"))
        diarizacion = diarize_pipeline(audio_sin_apertura)
    finally:
        if os.path.exists(audio_sin_apertura):
            os.remove(audio_sin_apertura)

    anotacion = (
        diarizacion.speaker_diarization
        if hasattr(diarizacion, "speaker_diarization")
        else diarizacion
    )
    turnos = [
        (turn.start + apertura, turn.end + apertura, speaker)
        for turn, _, speaker in anotacion.itertracks(yield_label=True)
    ]

    mejores_turnos: dict[str, dict[str, float]] = {}
    for inicio, fin, speaker in turnos:
        for limpio_inicio, limpio_fin in _clean_intervals(inicio, fin, speaker, turnos):
            duracion = min(limpio_fin - limpio_inicio, 11.0)
            if 4.0 <= duracion <= 11.0 and duracion > mejores_turnos.get(speaker, {}).get("dur", 0):
                mejores_turnos[speaker] = {
                    "inicio": limpio_inicio,
                    "fin": limpio_inicio + duracion,
                    "dur": duracion,
                }

    whisper = WhisperModel(
        "medium",
        device=device,
        compute_type="float16" if device == "cuda" else "int8",
    )
    personajes = {}
    for speaker, datos in mejores_turnos.items():
        ref_filename = f"{speaker}.wav"
        ref_path = os.path.join(banco_dir, ref_filename)
        muestra = audio_data[int(datos["inicio"] * sr):int(datos["fin"] * sr)]
        sf.write(ref_path, muestra, sr)

        y_16k, _ = librosa.load(ref_path, sr=16000, mono=True)
        segmentos, _ = whisper.transcribe(y_16k, language="es", vad_filter=True)
        texto_ref = " ".join(segmento.text.strip() for segmento in segmentos).strip()
        if len(texto_ref) > 5:
            personajes[speaker] = {
                "nombre_personaje": speaker,
                "archivo_wav": ref_filename,
                "texto_referencia": texto_ref,
                "duracion": round(datos["dur"], 2),
            }

    catalogo = {
        "serie_id": serie_id,
        "nombre_serie": nombre_serie,
        "idioma_destino": idioma_destino,
        "creado": date.today().isoformat(),
        "personajes": personajes,
    }
    catalogo_path = os.path.join(banco_dir, "catalogo.json")
    with open(catalogo_path, "w", encoding="utf-8") as f:
        json.dump(catalogo, f, ensure_ascii=False, indent=2)

    print(f"[OK] Banco de voces guardado en {catalogo_path} con {len(personajes)} actores.")
    return catalogo
