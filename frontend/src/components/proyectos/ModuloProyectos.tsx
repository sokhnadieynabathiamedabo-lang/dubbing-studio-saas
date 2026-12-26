import { useState } from 'react';
import { Plus, Film, Clock, Languages, CheckCircle2, Loader2, Trash2, ChevronRight } from 'lucide-react';
import type { Project } from '../../types';
import { useStore } from '../../store';
import { duracionCorta } from '../../lib/format';
import { nombreIdioma, codigoIdioma } from '../../lib/languages';
import NuevoProyecto from './NuevoProyecto';

const FASES_LABEL = ['Separando M&E', 'Diarizando personajes', 'Adaptando guion', 'Clonando voces', 'Lip-Sync'];

function TarjetaProyecto({ p, onOpen, activo }: { p: Project; onOpen: () => void; activo: boolean }) {
  const { eliminarProyecto } = useStore();
  return (
    <div
      onClick={onOpen}
      className={`group relative cursor-pointer rounded-xl border p-4 transition-all ${
        activo
          ? 'border-indigo-500/60 bg-indigo-500/5 shadow-[0_0_20px_rgba(99,102,241,0.08)]'
          : 'border-slate-800 bg-zinc-950 hover:border-slate-700 hover:bg-slate-950/60'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${p.estado === 'listo' ? 'bg-emerald-500/10 text-emerald-400' : p.estado === 'procesando' ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-400'}`}>
          {p.estado === 'listo' ? <Film size={19} /> : p.estado === 'procesando' ? <Loader2 size={19} className="animate-spin" /> : <Film size={19} />}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-zinc-100 truncate group-hover:text-indigo-300 transition-colors">{p.titulo}</h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1"><Clock size={11} />{duracionCorta(p.duracion)}</span>
            <span className="inline-flex items-center gap-1"><Languages size={11} />{codigoIdioma(p.idioma_origen)} → {codigoIdioma(p.idioma_destino)}</span>
            <span>{p.creado}</span>
          </div>
          {p.estado === 'procesando' && (
            <div className="mt-2.5">
              <div className="flex justify-between text-[11px] text-amber-300/90 mb-1">
                <span>{FASES_LABEL[p.fase - 1] ?? 'Procesando'}…</span>
                <span className="font-mono">{p.progreso}%</span>
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 rounded-full transition-all" style={{ width: `${p.progreso}%` }} />
              </div>
            </div>
          )}
          {p.estado === 'listo' && (
            <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-emerald-400">
              <CheckCircle2 size={11} /> Doblaje listo — {p.lineas.length} líneas · {p.speakers.length} personajes
            </div>
          )}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            eliminarProyecto(p.id);
          }}
          className="p-1.5 rounded-lg text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-rose-400 hover:bg-slate-800 transition-all"
          title="Eliminar proyecto"
        >
          <Trash2 size={15} />
        </button>
        <ChevronRight size={16} className="text-zinc-600 group-hover:text-indigo-400 self-center transition-colors" />
      </div>
    </div>
  );
}

export default function ModuloProyectos() {
  const { proyectos, proyectoActivo, setProyectoActivo, setModulo } = useStore();
  const [creando, setCreando] = useState(false);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Proyectos</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Doblaje automatizado sin límites de duración</p>
        </div>
        <button
          onClick={() => setCreando(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition-colors shadow-lg shadow-indigo-600/20"
        >
          <Plus size={16} /> Nuevo Proyecto
        </button>
      </div>

      <div className="space-y-2.5">
        {proyectos.map((p) => (
          <TarjetaProyecto
            key={p.id}
            p={p}
            activo={proyectoActivo?.id === p.id}
            onOpen={() => {
              setProyectoActivo(p.id);
              setModulo(p.estado === 'listo' ? 'estudio' : 'estudio');
            }}
          />
        ))}
      </div>

      {creando && <NuevoProyecto onClose={() => setCreando(false)} />}
    </div>
  );
}
