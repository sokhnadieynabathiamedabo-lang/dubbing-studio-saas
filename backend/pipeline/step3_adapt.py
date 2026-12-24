import json
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

def adaptar_guion(guion_path: str, idioma_origen: str = "jpn_Jpan", idioma_destino: str = "spa_Latn", device: str = "cuda"):
    with open(guion_path, "r", encoding="utf-8") as f:
        guion = json.load(f)
    modelo_id = "facebook/nllb-200-distilled-600M"
    print("[Fase 3] Traduciendo y adaptando guion a sílabas...")
    tokenizer = AutoTokenizer.from_pretrained(modelo_id, src_lang=idioma_origen)
    model = AutoModelForSeq2SeqLM.from_pretrained(modelo_id).to(device)
    id_destino = tokenizer.convert_tokens_to_ids(idioma_destino)

    for linea in guion["lineas"]:
        if linea["texto_es"]:
            continue
        duracion_seg = linea["fin"] - linea["inicio"]
        max_tokens = max(8, int((duracion_seg * 16) / 2.5))
        inputs = tokenizer(linea["texto_original"], return_tensors="pt", truncation=True, max_length=256).to(device)
        tokens = model.generate(**inputs, forced_bos_token_id=id_destino, max_new_tokens=max_tokens, length_penalty=0.85)
        linea["texto_es"] = tokenizer.batch_decode(tokens, skip_special_tokens=True)[0].strip()

    with open(guion_path, "w", encoding="utf-8") as f:
        json.dump(guion, f, ensure_ascii=False, indent=2)
    print("[OK] Guion adaptado.")
