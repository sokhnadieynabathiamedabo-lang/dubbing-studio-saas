import json, re
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

def contar_silabas_es(texto: str) -> int:
    return max(1, len(re.findall(r'[aeiouáéíóúü]+', texto.lower())))

def adaptar_guion(guion_path: str, idioma_origen: str = "jpn_Jpan", idioma_destino: str = "spa_Latn", device: str = "cuda"):
    """Traduce ajustando la longitud silábica al tiempo real de apertura de boca."""
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)

    modelo_id = "facebook/nllb-200-distilled-600M"
    print("[Fase 3] Traduciendo y calculando isocronía silábica para Lip-Sync...")
    tokenizer = AutoTokenizer.from_pretrained(modelo_id, src_lang=idioma_origen)
    model = AutoModelForSeq2SeqLM.from_pretrained(modelo_id).to(device)
    id_destino = tokenizer.convert_tokens_to_ids(idioma_destino)

    for linea in guion["lineas"]:
        if linea.get("texto_es"):
            continue
        duracion_seg = max(0.5, linea["fin"] - linea["inicio"])
        # En doblaje latino natural caben ~4.5 sílabas por segundo
        silabas_objetivo = max(2, int(duracion_seg * 4.5))
        max_tokens = max(6, int(silabas_objetivo * 1.4))

        inputs = tokenizer(linea["texto_original"], return_tensors="pt", truncation=True, max_length=256).to(device)
        tokens = model.generate(
            **inputs,
            forced_bos_token_id=id_destino,
            max_new_tokens=max_tokens,
            length_penalty=0.75  # Evita frases largas que se salgan de la boca del personaje
        )
        traduccion = tokenizer.batch_decode(tokens, skip_special_tokens=True)[0].strip()
        linea["texto_es"] = traduccion
        linea["silabas_es"] = contar_silabas_es(traduccion)

    with open(guion_path, "w", encoding="utf-8") as f:
        json.dump(guion, f, ensure_ascii=False, indent=2)
    print("[OK] Guion adaptado con control de sílabas.")
