# dubbing-studio-saas

## Google Colab / Kaggle

Desde la raíz del proyecto, ejecuta `./run_gpu.sh`. El script instala las dependencias de Python y del frontend, compila la interfaz y levanta FastAPI en el puerto 8000 junto con un túnel de `cloudflared`. Abre la URL pública que imprime `cloudflared`; la interfaz usa esa misma URL para llamar a la API automáticamente.