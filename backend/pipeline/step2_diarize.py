import json, os, soundfile as sf, whisperx

def analizar_y_diarizar(voces_wav: str, musica_me_wav: str, proyecto_dir: str, hf_token: str, idioma_origen: str = "ja", device: str = "cuda") -> str:
    compute_type = "float16" if device == "cuda" else "int8"
    print("[Fase 2] Transcribiendo con WhisperX (VAD activado, cero repeticiones)...")
    model = whisperx.load_model("large-v3", device, compute_type=compute_type, language=idioma_origen)
    audio = whisperx.load_audio(voces_wav)
    result = model.transcribe(audio, batch_size=8)
    
    print("[Fase 2] Alineando palabras al milisegundo...")
    model_a, metadata = whisperx.load_align_model(language_code=idioma_origen, device=device)
    result = whisperx.align(result["segments"], model_a, metadata, audio, device, return_char_alignments=False)
    
    print("[Fase 2] Identificando personajes (Diarización)...")
    diarize_model = whisperx.DiarizationPipeline(use_auth_token=hf_token, device=device)
    diarize_segments = diarize_model(audio)
    result = whisperx.assign_word_speakers(diarize_segments, result)
    
    clips_dir = os.path.join(proyecto_dir, "clips")
    os.makedirs(clips_dir, exist_ok=True)
    audio_data, sr = sf.read(voces_wav)
    
    mejores_muestras = {}
    lineas_guion = []
    
    for idx, seg in enumerate(result["segments"]):
        texto = seg["text"].strip()
        duracion = seg["end"] - seg["start"]
        speaker = seg.get("speaker", "SPEAKER_00")
        if len(texto) < 2 or duracion < 0.45:
            continue
        if duracion >= 3.0:
            dur_actual = mejores_muestras.get(speaker, {}).get("duracion", 0)
            if dur_actual < duracion <= 12.0:
                mejores_muestras[speaker] = {"inicio": seg["start"], "fin": seg["end"], "duracion": duracion}
        lineas_guion.append({
            "id": idx + 1,
            "inicio": round(seg["start"], 3),
            "fin": round(seg["end"], 3),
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
