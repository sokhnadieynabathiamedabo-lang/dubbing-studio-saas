import json, os, torch, soundfile as sf, librosa
from faster_whisper import WhisperModel
from pyannote.audio import Pipeline

def analizar_y_diarizar(voces_wav: str, musica_me_wav: str, proyecto_dir: str, hf_token: str, idioma_origen: str = "ja", device: str = "cuda") -> str:
    compute_type = "float16" if device == "cuda" else "int8"
    print("[Fase 2] Transcribiendo con Faster-Whisper (VAD activado, cero repeticiones)...")
    model = WhisperModel("large-v3", device=device, compute_type=compute_type)
    audio_16k, _ = librosa.load(voces_wav, sr=16000, mono=True)
    segments, _ = model.transcribe(
        audio_16k,
        language=idioma_origen,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=400),
        condition_on_previous_text=False
    )
    lista_segs = list(segments)

    print("[Fase 2] Identificando personajes (Pyannote Diarization)...")
    diarize_pipeline = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1", token=hf_token)
    if device == "cuda":
        diarize_pipeline.to(torch.device("cuda"))
    diarizacion = diarize_pipeline(voces_wav)

    turnos = [(turn.start, turn.end, speaker) for turn, _, speaker in (diarizacion.speaker_diarization if hasattr(diarizacion, "speaker_diarization") else diarizacion).itertracks(yield_label=True)]

    def detectar_hablante(ini, fin):
        mejor_spk, max_solape = "SPEAKER_00", 0.0
        for t_ini, t_fin, spk in turnos:
            solape = max(0.0, min(fin, t_fin) - max(ini, t_ini))
            if solape > max_solape:
                max_solape, mejor_spk = solape, spk
        return mejor_spk

    clips_dir = os.path.join(proyecto_dir, "clips")
    os.makedirs(clips_dir, exist_ok=True)
    audio_data, sr = sf.read(voces_wav)

    mejores_muestras = {}
    lineas_guion = []

    for idx, seg in enumerate(lista_segs):
        texto = seg.text.strip()
        duracion = seg.end - seg.start
        if len(texto) < 2 or duracion < 0.45:
            continue
        speaker = detectar_hablante(seg.start, seg.end)
        if duracion >= 3.0:
            dur_actual = mejores_muestras.get(speaker, {}).get("duracion", 0)
            if dur_actual < duracion <= 12.0:
                mejores_muestras[speaker] = {"inicio": seg.start, "fin": seg.end, "duracion": duracion}
        lineas_guion.append({
            "id": idx + 1,
            "inicio": round(seg.start, 3),
            "fin": round(seg.end, 3),
            "personaje": speaker,
            "texto_original": texto,
            "texto_es": "",
            "audio_generado": f"clips/linea_{idx+1:03d}.wav"
        })

    personajes_info = {}
    for speaker, datos in mejores_muestras.items():
        ref_path = os.path.join(clips_dir, f"ref_{speaker}.wav")
        sf.write(ref_path, audio_data[int(datos["inicio"] * sr):int(datos["fin"] * sr)], sr)
        personajes_info[speaker] = {"nombre": speaker, "voz_ref": f"clips/ref_{speaker}.wav"}

    guion_data = {"pista_me": musica_me_wav, "voces_orig": voces_wav, "personajes": personajes_info, "lineas": lineas_guion}
    guion_path = os.path.join(proyecto_dir, "guion.json")
    with open(guion_path, "w", encoding="utf-8") as f:
        json.dump(guion_data, f, ensure_ascii=False, indent=2)
    print(f"[OK] Guion generado en {guion_path} con {len(personajes_info)} personajes.")
    return guion_path
