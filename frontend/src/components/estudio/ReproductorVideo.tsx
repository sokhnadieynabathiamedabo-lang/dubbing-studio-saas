import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, Mic, Sparkles, Languages } from 'lucide-react';
import { duracionCorta } from '../../lib/format';
import { apiUrl as resolveApiUrl } from '../../lib/api';

interface Props {
  videoUrl?: string;
  apiUrl?: string;
  titulo: string;
  tiempo: number;
  duracion: number;
  onTiempo: (t: number) => void;
  audioDoblado: boolean;
  onToggleAudio: () => void;
  velocidad: number;
  onVelocidad: (v: number) => void;
  lipsync: boolean;
  onLipsync: () => void;
  lipsyncDisponible: boolean;
}

const VELOCIDADES = [0.5, 0.75, 1, 1.25, 1.5];

export default function ReproductorVideo({
  videoUrl,
  apiUrl,
  titulo,
  tiempo,
  duracion,
  onTiempo,
  audioDoblado,
  onToggleAudio,
  velocidad,
  onVelocidad,
  lipsync,
  onLipsync,
  lipsyncDisponible,
}: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [vol, setVol] = useState(0.9);
  const source = videoUrl?.trim() ? resolveApiUrl(apiUrl ?? '', videoUrl) : '';

  useEffect(() => {
    const v = ref.current;
    if (v) {
      v.playbackRate = velocidad;
      v.volume = vol;
    }
  }, [velocidad, vol]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = tiempo;
  }, [tiempo]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (reproduciendo) {
      v.pause();
      setReproduciendo(false);
    } else {
      v.play().then(() => setReproduciendo(true)).catch(() => setReproduciendo(false));
    }
  };

  return (
    <div className="flex flex-col bg-zinc-950 border border-slate-800 rounded-xl overflow-hidden">
      <div className="relative bg-black aspect-video flex items-center justify-center">
        {source ? (
          <video
            ref={ref}
            src={source}
            className="w-full h-full object-contain"
            onTimeUpdate={(e) => onTiempo(e.currentTarget.currentTime)}
            onClick={toggle}
            onEnded={() => setReproduciendo(false)}
            onError={() => setReproduciendo(false)}
          />
        ) : (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-zinc-950 to-slate-900 cursor-pointer group"
            onClick={toggle}
          >
            <div className={`w-14 h-14 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center transition-all group-hover:scale-110 group-hover:border-indigo-500/60 ${reproduciendo ? '' : 'group-hover:bg-indigo-500/20'}`}>
              {reproduciendo ? <Pause size={22} className="text-zinc-200" /> : <Play size={22} className="text-zinc-200 translate-x-0.5" />}
            </div>
            <p className="mt-3 text-xs text-zinc-500 max-w-[70%] text-center truncate">{titulo}</p>
            {!reproduciendo && <p className="mt-1 text-[10px] text-zinc-600">Vista previa simulada — conecta el servidor para el video real</p>}
          </div>
        )}
        {reproduciendo && !source && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded bg-black/60 text-[10px] text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> {audioDoblado ? 'DOBLADO' : 'ORIGINAL'}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5 border-t border-slate-800 bg-zinc-950">
        <button
          onClick={toggle}
          className="w-9 h-9 rounded-full bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white transition-colors shrink-0"
        >
          {reproduciendo ? <Pause size={16} /> : <Play size={16} className="translate-x-0.5" />}
        </button>

        <span className="text-xs font-mono text-zinc-400 tabular-nums shrink-0">
          {duracionCorta(tiempo)} / {duracionCorta(duracion)}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <Volume2 size={14} className="text-zinc-500" />
          <input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="w-16 accent-indigo-500" />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {VELOCIDADES.map((v) => (
            <button
              key={v}
              onClick={() => onVelocidad(v)}
              className={`px-1.5 py-0.5 text-[10px] rounded transition-colors ${velocidad === v ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40' : 'text-zinc-500 hover:text-zinc-300 border border-transparent'}`}
            >
              {v}x
            </button>
          ))}
        </div>

        <div className="flex-1" />

        <button
          onClick={onToggleAudio}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            audioDoblado ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800/60 text-zinc-400 border border-slate-700 hover:text-zinc-200'
          }`}
          title="Alternar entre Audio Original y Audio Doblado"
        >
          {audioDoblado ? <Languages size={13} /> : <Mic size={13} />}
          {audioDoblado ? 'Doblado' : 'Original'}
        </button>

        <button
          onClick={onLipsync}
          disabled={!lipsyncDisponible}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            lipsync ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40' : 'bg-slate-800/60 text-zinc-400 border border-slate-700 hover:text-zinc-200'
          }`}
          title={lipsyncDisponible ? 'Sincronización labial por IA' : 'Requiere proyecto con lip-sync activado'}
        >
          <Sparkles size={13} />
          Lip-Sync Visual
        </button>
      </div>
    </div>
  );
}
