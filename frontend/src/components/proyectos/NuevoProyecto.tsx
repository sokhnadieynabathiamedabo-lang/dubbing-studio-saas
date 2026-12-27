import { useState } from 'react';
import { X, Loader2, CheckCircle2, AlertTriangle, Sparkles, UploadCloud } from 'lucide-react';
import { useStore } from '../../store';
import type { Project } from '../../types';
import LanguageSelect, { SerieSelect } from '../shared/LanguageSelect';
import VideoDropzone, { UploadProgress } from './VideoDropzone';
import { nombreIdioma } from '../../lib/languages';
import { uid } from '../../lib/format';
import { ApiError } from '../../lib/api';

const FASES_LABEL = ['Separando M&E', 'Diarizando personajes', 'Adaptando guion por sílabas', 'Clonando voces', 'Lip-Sync'];

type Paso = 'form' | 'subiendo' | 'procesando' | 'listo' | 'error';

export default function NuevoProyecto({ onClose }: { onClose: () => void }) {
  const { api, ajustes, bancos, agregarProyecto, usandoDemo } = useStore();
  const [video, setVideo] = useState<File | null>(null);
  const [subtitulo, setSubtitulo] = useState<File | null>(null);
  const [origen, setOrigen] = useState('ja');
  const [destino, setDestino] = useState('es-419');
  const [serieId, setSerieId] = useState<string>('');
  const [lipsync, setLipsync] = useState(true);
  const [paso, setPaso] = useState<Paso>('form');
  const [pct, setPct] = useState(0);
  const [error, setError] = useState('');
  const [fase, setFase] = useState(0);
  const [nuevoId, setNuevoId] = useState('');

  const bancoSel = bancos.find((b) => b.id === serieId) ?? null;

  const enviar = async () => {
    if (!video) return;
    setError('');
    if (!api) {
      const p: Project = {
        id: uid('prj'),
        titulo: video.name.replace(/\.[^.]+$/, ''),
        idioma_origen: origen,
        idioma_destino: destino,
        serie_id: serieId || null,
        estado: 'listo',
        fase: 5,
        progreso: 100,
        duracion: 1380,
        videoUrl: URL.createObjectURL(video),
        subtituloNombre: subtitulo?.name,
        creado: new Date().toISOString().slice(0, 10),
        meVol: 0.8,
        autoDucking: 6,
        speakers: bancoSel
          ? bancoSel.voces.map((v, i) => ({
              id: `SPEAKER_0${i}`,
              nombre: v.nombre,
              vozBanco: v.id,
              emocion: 'neutro' as const,
              velocidad: 1,
              volumen: 1,
            }))
          : [
              { id: 'SPEAKER_00', nombre: 'Personaje 1', vozBanco: null, emocion: 'neutro' as const, velocidad: 1, volumen: 1 },
              { id: 'SPEAKER_01', nombre: 'Personaje 2', vozBanco: null, emocion: 'neutro' as const, velocidad: 1, volumen: 1 },
            ],
        lineas: [],
      };
      setPaso('listo');
      setNuevoId(p.id);
      agregarProyecto(p);
      return;
    }

    setPaso('subiendo');
    try {
      const res = await api.uploadConProgreso('/api/proyectos/crear', (() => {
        const fd = new FormData();
        fd.append('video', video);
        if (subtitulo) fd.append('srt_opcional', subtitulo);
        fd.append('hf_token', ajustes.hfToken);
        fd.append('idioma_origen', origen);
        fd.append('idioma_destino', destino);
        if (serieId) fd.append('serie_id', serieId);
        fd.append('activar_lipsync_visual', String(lipsync));
        return fd;
      })(), setPct);
      const proyectoId = (res as { proyecto_id?: string })?.proyecto_id ?? uid('prj');
      setNuevoId(proyectoId);
      setPaso('procesando');
      setFase(1);
      setPct(0);
      polling(proyectoId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo subir el video al servidor GPU.');
      setPaso('error');
    }
  };

  const polling = (proyectoId: string) => {
    if (!api) return;
    const iv = setInterval(async () => {
      try {
        const st = await api.estadoProyecto(proyectoId);
        if (st.fase) setFase(st.fase);
        if (typeof st.progreso === 'number') setPct(st.progreso);
        if (st.estado === 'listo' || (typeof st.progreso === 'number' && st.progreso >= 100)) {
          clearInterval(iv);
          agregarProyecto(st);
          setPaso('listo');
        }
        if (st.estado === 'error') {
          clearInterval(iv);
          setError('El servidor reportó un error procesando el video.');
          setPaso('error');
        }
      } catch {
        /* reintenta en el siguiente tick */
      }
    }, 3000);
  };

  const puedeEnviar = video && paso === 'form';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-zinc-900 border border-slate-800 rounded-2xl shadow-2xl my-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="font-semibold text-zinc-100">Nuevo Proyecto de Doblaje</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-slate-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {paso === 'error' && (
            <div className="flex items-start gap-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Error al crear el proyecto</p>
                <p className="text-rose-300/80 text-xs mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {paso === 'listo' ? (
            <div className="text-center py-6">
              <CheckCircle2 size={44} className="text-emerald-400 mx-auto mb-3" />
              <h3 className="font-semibold text-zinc-100">¡Proyecto creado!</h3>
              <p className="text-sm text-zinc-500 mt-1">
                {usandoDemo
                  ? 'Se creó en modo demo (sin servidor conectado). El Estudio Multipista está listo para explorar.'
                  : 'El servidor está procesando el doblaje. Podrás seguir el progreso por fases en el proyecto.'}
              </p>
              <button
                onClick={onClose}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition-colors"
              >
                Abrir Estudio Multipista
              </button>
            </div>
          ) : paso === 'subiendo' ? (
            <div className="py-4 space-y-3">
              <UploadProgress pct={pct} fase={`Subiendo video al servidor GPU… (${(video?.size ?? 0) / 1024 / 1024 > 1024 ? (video!.size / 1024 / 1024 / 1024).toFixed(2) + ' GB' : ((video?.size ?? 0) / 1024 / 1024).toFixed(1) + ' MB'})`} />
              <p className="text-xs text-zinc-500 text-center">Subida real con XMLHttpRequest — no cierres esta ventana.</p>
            </div>
          ) : paso === 'procesando' ? (
            <div className="py-6 space-y-4">
              <div className="flex items-center gap-3 justify-center">
                <Loader2 size={20} className="animate-spin text-indigo-400" />
                <span className="text-sm text-zinc-200">{FASES_LABEL[fase - 1] ?? 'Iniciando'}…</span>
                <span className="text-sm font-mono text-indigo-300">{pct}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden max-w-sm mx-auto">
                <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto mt-4">
                {FASES_LABEL.map((f, i) => (
                  <div key={f} className={`flex items-center gap-2 text-xs ${i + 1 < fase ? 'text-emerald-400' : i + 1 === fase ? 'text-amber-300' : 'text-zinc-600'}`}>
                    {i + 1 < fase ? <CheckCircle2 size={12} /> : i + 1 === fase ? <Loader2 size={12} className="animate-spin" /> : <span className="w-3 h-3 rounded-full border border-current" />}
                    {i + 1}. {f}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <VideoDropzone video={video} subtitulo={subtitulo} onVideo={setVideo} onSubtitulo={setSubtitulo} />

              <div className="grid grid-cols-2 gap-3">
                <LanguageSelect label="Idioma Origen" value={origen} onChange={setOrigen} />
                <LanguageSelect label="Idioma Destino" value={destino} onChange={setDestino} />
              </div>

              <SerieSelect value={serieId} onChange={(v) => setSerieId(v ?? '')} />
              {bancoSel && (
                <div className="flex items-start gap-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30 px-3 py-2 text-xs text-indigo-300">
                  <Sparkles size={13} className="shrink-0 mt-0.5" />
                  Se usarán las {bancoSel.voces.length} voces clonadas de "{bancoSel.nombre_serie}" ({nombreIdioma(bancoSel.idioma_destino)}).
                </div>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input type="checkbox" checked={lipsync} onChange={(e) => setLipsync(e.target.checked)} className="w-4 h-4 accent-indigo-500" />
                <span className="text-sm text-zinc-300">Activar Lip-Sync Visual (sincronización labial por IA)</span>
              </label>

              {!usandoDemo && !ajustes.hfToken && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-300">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                  No has configurado tu Token de HuggingFace. La clonación de voces puede fallar sin él.
                </div>
              )}
            </>
          )}
        </div>

        {paso !== 'listo' && paso !== 'subiendo' && paso !== 'procesando' && (
          <div className="flex justify-end gap-3 px-5 py-4 border-t border-slate-800 bg-slate-950/50">
            <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg text-zinc-300 hover:bg-slate-800 transition-colors">
              Cancelar
            </button>
            <button
              onClick={enviar}
              disabled={!puedeEnviar}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
            >
              <UploadCloud size={15} /> Crear Proyecto
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
