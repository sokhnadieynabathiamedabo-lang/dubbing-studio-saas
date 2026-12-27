import { useState } from 'react';
import { Download, Film, Layers, FileAudio, Loader2, CheckCircle2, AlertTriangle, HardDrive } from 'lucide-react';
import { useStore } from '../../store';
import type { FormatoExport } from '../../types';
import { ApiError } from '../../lib/api';
import { apiUrl as resolveApiUrl } from '../../lib/api';

const FORMATOS: { id: FormatoExport; titulo: string; desc: string; icon: typeof Film; detalle: string[] }[] = [
  {
    id: 'mp4',
    titulo: 'Video MP4',
    desc: 'Master universal para YouTube y redes',
    icon: Film,
    detalle: ['H.264 alta calidad', 'AAC 320 kbps', 'Doblaje mezclado con M&E'],
  },
  {
    id: 'mkv',
    titulo: 'Video MKV Dual-Audio',
    desc: 'Pistas seleccionables: original + doblada',
    icon: Layers,
    detalle: ['Pista Audio Original', 'Pista Audio Doblado', 'Subtítulos incrustados'],
  },
  {
    id: 'stems',
    titulo: 'Stems WAV (solo audio)',
    desc: 'Pistas separadas para tu DAW',
    icon: FileAudio,
    detalle: ['Voces dobladas WAV', 'M&E WAV', 'Sin pérdida de calidad'],
  },
];

export default function ModuloExportar() {
  const { proyectoActivo, api, usandoDemo } = useStore();
  const [formato, setFormato] = useState<FormatoExport>('mp4');
  const [dual, setDual] = useState(true);
  const [volMe, setVolMe] = useState(proyectoActivo?.meVol ?? 0.8);
  const [volVoces, setVolVoces] = useState(1);
  const [estado, setEstado] = useState<'form' | 'exportando' | 'listo' | 'error'>('form');
  const [pct, setPct] = useState(0);
  const [urlDescarga, setUrlDescarga] = useState('');
  const [error, setError] = useState('');

  if (!proyectoActivo) {
    return <div className="max-w-5xl mx-auto text-center py-24 text-zinc-500">Selecciona un proyecto en la barra superior para exportar.</div>;
  }

  const listo = proyectoActivo.estado === 'listo';

  const exportar = async () => {
    setError('');
    setEstado('exportando');
    setPct(0);
    if (!api || usandoDemo) {
      // simulación local de progreso
      for (let i = 1; i <= 20; i++) {
        await new Promise((r) => setTimeout(r, 120));
        setPct(i * 5);
      }
      const blob = new Blob([new ArrayBuffer(1024)], { type: 'video/mp4' });
      setUrlDescarga(URL.createObjectURL(blob));
      setEstado('listo');
      return;
    }
    try {
      const res = await api.exportar(proyectoActivo.id, {
        formato,
        incluir_dual_audio: formato === 'mkv' ? dual : false,
        volumen_me: volMe,
        volumen_voces: volVoces,
      });
      setUrlDescarga(resolveApiUrl(api.baseUrl, res.url));
      setPct(100);
      setEstado('listo');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo exportar en el servidor.');
      setEstado('error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-zinc-100">Exportación y Masterización</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{proyectoActivo.titulo}</p>
      </div>

      {!listo && (
        <div className="flex items-start gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-sm text-amber-300 mb-5">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          El doblaje aún está en proceso ({proyectoActivo.progreso}%). Puedes configurar la exportación, pero espera a que esté listo.
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-3 mb-6">
        {FORMATOS.map(({ id, titulo, desc, icon: Icon, detalle }) => (
          <button
            key={id}
            onClick={() => setFormato(id)}
            className={`text-left rounded-xl border p-4 transition-all ${formato === id ? 'border-indigo-500/60 bg-indigo-500/5 shadow-[0_0_20px_rgba(99,102,241,0.1)]' : 'border-slate-800 bg-zinc-950 hover:border-slate-700'}`}
          >
            <Icon size={20} className={formato === id ? 'text-indigo-400' : 'text-zinc-500'} />
            <h3 className="text-sm font-semibold text-zinc-100 mt-2">{titulo}</h3>
            <p className="text-xs text-zinc-500 mt-0.5">{desc}</p>
            <ul className="mt-2.5 space-y-1">
              {detalle.map((d) => (
                <li key={d} className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                  <span className={`w-1 h-1 rounded-full ${formato === id ? 'bg-indigo-400' : 'bg-zinc-600'}`} /> {d}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>

      <div className="bg-zinc-950 border border-slate-800 rounded-xl p-5 space-y-5">
        {formato === 'mkv' && (
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input type="checkbox" checked={dual} onChange={(e) => setDual(e.target.checked)} className="w-4 h-4 accent-indigo-500" />
            <span className="text-sm text-zinc-300">Incluir pista de Audio Original junto a la Doblada (Dual-Audio seleccionable)</span>
          </label>
        )}

        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <label className="flex justify-between text-xs font-medium text-zinc-400 mb-1.5">
              Volumen M&E <span className="font-mono text-amber-300">{Math.round(volMe * 100)}%</span>
            </label>
            <input type="range" min={0} max={1.5} step={0.05} value={volMe} onChange={(e) => setVolMe(Number(e.target.value))} className="w-full accent-amber-500" />
          </div>
          <div>
            <label className="flex justify-between text-xs font-medium text-zinc-400 mb-1.5">
              Volumen Voces Dobladas <span className="font-mono text-emerald-300">{Math.round(volVoces * 100)}%</span>
            </label>
            <input type="range" min={0} max={1.5} step={0.05} value={volVoces} onChange={(e) => setVolVoces(Number(e.target.value))} className="w-full accent-emerald-500" />
          </div>
        </div>

        {estado === 'exportando' && (
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 flex items-center gap-1.5"><Loader2 size={12} className="animate-spin text-indigo-400" /> Masterizando y codificando…</span>
              <span className="font-mono text-indigo-300">{pct}%</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {estado === 'listo' && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-300">
              <CheckCircle2 size={17} />
              {usandoDemo ? 'Exportación de demostración lista.' : '¡Master listo en el servidor GPU!'}
            </div>
            <a
              href={urlDescarga || undefined}
              download={`${proyectoActivo.titulo.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_')}.${formato === 'stems' ? 'zip' : formato}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white transition-colors shrink-0"
            >
              <Download size={15} /> Descargar
            </a>
          </div>
        )}

        {estado === 'error' && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300 flex items-start gap-2">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" /> {error}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <p className="text-[11px] text-zinc-600 flex items-center gap-1.5">
            <HardDrive size={11} />
            {usandoDemo ? 'Demo: el archivo descargado es de ejemplo.' : 'El archivo se genera en tu servidor GPU y descarga directo.'}
          </p>
          <button
            onClick={exportar}
            disabled={estado === 'exportando' || !listo}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white transition-colors shadow-lg shadow-indigo-600/20"
          >
            {estado === 'exportando' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {estado === 'exportando' ? 'Exportando…' : 'Exportar ahora'}
          </button>
        </div>
      </div>
    </div>
  );
}
