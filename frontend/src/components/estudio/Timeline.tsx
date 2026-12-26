import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Music, Volume2, MessageSquare, GripHorizontal, ArrowLeftRight } from 'lucide-react';
import type { DialogueLine, Speaker } from '../../types';
import { colorSpeaker } from '../../lib/format';
import { duracionCorta } from '../../lib/format';

interface Props {
  duracion: number;
  tiempo: number;
  onTiempo: (t: number) => void;
  lineas: DialogueLine[];
  speakers: Speaker[];
  meVol: number;
  autoDucking: number;
  onMeVol: (v: number) => void;
  onAutoDucking: (v: number) => void;
  onMoverLinea: (id: string, inicio: number, fin: number) => void;
  onSeleccionarLinea: (id: string) => void;
  lineaSeleccionada: string | null;
}

const PX_POR_SEG_INICIAL = 40;

export default function Timeline({
  duracion,
  tiempo,
  onTiempo,
  lineas,
  speakers,
  meVol,
  autoDucking,
  onMeVol,
  onAutoDucking,
  onMoverLinea,
  onSeleccionarLinea,
  lineaSeleccionada,
}: Props) {
  const [zoom, setZoom] = useState(1);
  const trackRef = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ id: string; modo: 'mover' | 'inicio' | 'fin'; x0: number; ini0: number; fin0: number } | null>(null);
  const pxSeg = PX_POR_SEG_INICIAL * zoom;

  const px = useCallback((s: number) => s * pxSeg, [pxSeg]);
  const seg = useCallback((p: number) => p / pxSeg, [pxSeg]);

  const anchoTotal = Math.max(px(duracion) + 80, 400);

  const clicRegla = (e: React.MouseEvent) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    onTiempo(Math.min(seg(e.clientX - rect.left), duracion));
  };

  const onPointerDown = (id: string, modo: 'mover' | 'inicio' | 'fin') => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const ln = lineas.find((l) => l.id === id);
    if (!ln) return;
    arrastre.current = { id, modo, x0: e.clientX, ini0: ln.inicio, fin0: ln.fin };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const a = arrastre.current;
    if (!a) return;
    const dSeg = seg(e.clientX - a.x0);
    const durMin = 0.4;
    if (a.modo === 'mover') {
      const dur = a.fin0 - a.ini0;
      const nuevo = Math.max(0, Math.min(duracion - dur, a.ini0 + dSeg));
      onMoverLinea(a.id, nuevo, nuevo + dur);
    } else if (a.modo === 'inicio') {
      const nuevo = Math.max(0, Math.min(a.fin0 - durMin, a.ini0 + dSeg));
      onMoverLinea(a.id, nuevo, a.fin0);
    } else {
      const nuevo = Math.max(a.ini0 + durMin, Math.min(duracion, a.fin0 + dSeg));
      onMoverLinea(a.id, a.ini0, nuevo);
    }
  };

  const onPointerUp = () => {
    arrastre.current = null;
  };

  // marcas de regla cada 10s o adaptado al zoom
  const pasoMarca = pxSeg >= 80 ? 5 : pxSeg >= 40 ? 10 : pxSeg >= 20 ? 30 : 60;
  const marcas: number[] = [];
  for (let t = 0; t <= duracion; t += pasoMarca) marcas.push(t);

  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = Math.max(0, px(tiempo) - el.clientWidth / 2);
  }, [tiempo, px]);

  return (
    <div className="bg-zinc-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold text-zinc-100">Línea de Tiempo</span>
          <span className="text-xs font-mono text-indigo-300 tabular-nums">{duracionCorta(tiempo)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setZoom((z) => Math.max(0.25, z / 1.4))} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-slate-800 transition-colors" title="Alejar">
            <ZoomOut size={15} />
          </button>
          <button onClick={() => setZoom((z) => Math.min(8, z * 1.4))} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-slate-800 transition-colors" title="Acercar">
            <ZoomIn size={15} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}>
        <div style={{ width: anchoTotal }} className="relative">
          {/* Regla de tiempo / Pista 1 */}
          <div ref={trackRef} className="relative h-8 border-b border-slate-800 cursor-pointer select-none" onClick={clicRegla}>
            {marcas.map((t) => (
              <div key={t} className="absolute top-0 bottom-0 border-l border-slate-800" style={{ left: px(t) }}>
                <span className="absolute top-1 left-1 text-[9px] font-mono text-zinc-600">{duracionCorta(t)}</span>
              </div>
            ))}
          </div>

          {/* Cabezal rojo */}
          <div className="absolute top-0 bottom-0 pointer-events-none z-20" style={{ left: px(tiempo) }}>
            <div className="h-full w-px bg-rose-500" />
            <div className="absolute -top-0 -left-[5px] w-[11px] h-[11px] rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]" />
          </div>

          {/* Pista 2: M&E */}
          <div className="relative h-12 border-b border-slate-800 bg-slate-950/40">
            <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-[10px] text-zinc-500 bg-zinc-950/80 px-1.5 py-0.5 rounded border border-slate-800 z-10">
              <Music size={10} className="text-amber-400" /> M&E
            </div>
            <div className="absolute inset-x-0 top-2 bottom-2 mx-16 rounded bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-amber-500/15 border border-amber-500/25 overflow-hidden">
              <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 20">
                <path d="M0 10 Q 5 4, 10 10 T 20 10 T 30 12 T 40 8 T 50 10 T 60 11 T 70 7 T 80 12 T 90 10 T 100 10" stroke="rgb(245 158 11 / 0.55)" fill="none" strokeWidth="0.8" />
                <path d="M0 10 Q 5 15, 10 10 T 20 10 T 30 9 T 40 13 T 50 10 T 60 8 T 70 14 T 80 7 T 90 10 T 100 10" stroke="rgb(245 158 11 / 0.3)" fill="none" strokeWidth="0.8" />
              </svg>
            </div>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2 z-10">
              <div className="flex items-center gap-1 bg-zinc-950/90 border border-slate-800 rounded px-1.5 py-0.5">
                <Volume2 size={10} className="text-zinc-500" />
                <input type="range" min={0} max={1.5} step={0.05} value={meVol} onChange={(e) => onMeVol(Number(e.target.value))} className="w-14 accent-amber-500" title="Volumen M&E" />
              </div>
              <div className="flex items-center gap-1 bg-zinc-950/90 border border-slate-800 rounded px-1.5 py-0.5" title="Auto-Ducking: cuánto baja la música cuando hablan">
                <ArrowLeftRight size={10} className="text-emerald-400" />
                <input type="range" min={0} max={12} step={1} value={autoDucking} onChange={(e) => onAutoDucking(Number(e.target.value))} className="w-14 accent-emerald-500" />
                <span className="text-[9px] font-mono text-emerald-300">-{autoDucking}dB</span>
              </div>
            </div>
          </div>

          {/* Pista 3: Diálogos doblados */}
          <div className="relative h-24 bg-slate-950/20">
            <div className="absolute left-2 top-1.5 flex items-center gap-1.5 text-[10px] text-zinc-500 bg-zinc-950/80 px-1.5 py-0.5 rounded border border-slate-800 z-10">
              <MessageSquare size={10} className="text-indigo-400" /> Diálogos
            </div>
            {lineas.map((ln) => {
              const idx = speakers.findIndex((s) => s.id === ln.personaje);
              const c = colorSpeaker(idx >= 0 ? idx : 0);
              const spk = speakers[idx];
              const sel = lineaSeleccionada === ln.id;
              return (
                <div
                  key={ln.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeleccionarLinea(ln.id);
                  }}
                  onPointerDown={onPointerDown(ln.id, 'mover')}
                  className={`absolute top-7 h-14 rounded-lg border cursor-grab active:cursor-grabbing overflow-hidden transition-shadow group ${c.bg} ${c.border} ${sel ? 'ring-2 ring-rose-500/60 shadow-lg' : 'hover:shadow-md'}`}
                  style={{ left: px(ln.inicio), width: Math.max(px(ln.fin - ln.inicio), 24) }}
                >
                  <div className={`h-1 ${c.solid} opacity-60`} />
                  <div className="px-2 py-1">
                    <p className={`text-[10px] font-medium truncate ${c.text}`}>{spk?.nombre ?? ln.personaje}</p>
                    <p className="text-[9px] text-zinc-400 truncate leading-tight mt-0.5">{ln.texto_destino || ln.texto_original}</p>
                  </div>
                  <GripHorizontal size={11} className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 ${c.text} opacity-50`} />
                  {/* bordes para estirar */}
                  <div onPointerDown={onPointerDown(ln.id, 'inicio')} className="absolute left-0 top-0 bottom-0 w-1.5 cursor-w-resize hover:bg-white/20" />
                  <div onPointerDown={onPointerDown(ln.id, 'fin')} className="absolute right-0 top-0 bottom-0 w-1.5 cursor-e-resize hover:bg-white/20" />
                </div>
              );
            })}
            {lineas.length === 0 && (
              <p className="absolute inset-0 flex items-center justify-center text-xs text-zinc-600">
                Los clips doblados aparecerán aquí cuando el guion esté listo
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
