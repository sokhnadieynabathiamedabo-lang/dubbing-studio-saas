import { useState } from 'react';
import { User, ChevronDown, Mic2, RotateCcw } from 'lucide-react';
import type { Speaker, Emocion } from '../../types';
import { useStore } from '../../store';
import { colorSpeaker, iniciales } from '../../lib/format';

interface Props {
  speakers: Speaker[];
  onChange: (id: string, patch: Partial<Speaker>) => void;
}

const EMOCIONES: { id: Emocion; label: string }[] = [
  { id: 'neutro', label: 'Neutro' },
  { id: 'epico', label: 'Épico / Grito' },
  { id: 'triste', label: 'Triste' },
  { id: 'susurro', label: 'Susurro' },
  { id: 'alegre', label: 'Alegre' },
];

export default function PanelActores({ speakers, onChange }: Props) {
  const { bancos } = useStore();
  const [expandido, setExpandido] = useState<string | null>(null);
  const vocesTotales = bancos.flatMap((b) => b.voces.map((v) => ({ ...v, banco: b.nombre_serie })));

  return (
    <div className="flex flex-col bg-zinc-950 border border-slate-800 rounded-xl overflow-hidden h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <User size={16} className="text-indigo-400" />
          <h3 className="text-sm font-semibold text-zinc-100">Dirección de Actores</h3>
        </div>
        <span className="text-xs text-zinc-500">{speakers.length} personajes</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {speakers.length === 0 && (
          <p className="text-xs text-zinc-600 text-center py-8">
            Los personajes aparecerán aquí cuando el servidor termine la diarización.
          </p>
        )}
        {speakers.map((s, idx) => {
          const c = colorSpeaker(idx);
          const abierto = expandido === s.id;
          return (
            <div key={s.id} className={`rounded-lg border transition-colors ${abierto ? c.border : 'border-slate-800'}`}>
              <button
                onClick={() => setExpandido(abierto ? null : s.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-900/50 transition-colors rounded-lg"
              >
                <div className={`w-8 h-8 rounded-full ${c.solid} flex items-center justify-center text-[11px] font-semibold text-white shrink-0`}>
                  {iniciales(s.nombre || s.id)}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-zinc-100 truncate">{s.nombre}</p>
                  <p className="text-[11px] text-zinc-500">{s.id} · {s.vozBanco ? 'Voz asignada' : 'Sin voz del banco'}</p>
                </div>
                <ChevronDown size={14} className={`text-zinc-500 transition-transform ${abierto ? 'rotate-180' : ''}`} />
              </button>

              {abierto && (
                <div className="px-3 pb-3 pt-1 space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Nombre real</label>
                    <input
                      value={s.nombre}
                      onChange={(e) => onChange(s.id, { nombre: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 transition"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 mb-1">
                      <Mic2 size={11} /> Voz del Banco de Voces
                    </label>
                    <select
                      value={s.vozBanco ?? ''}
                      onChange={(e) => onChange(s.id, { vozBanco: e.target.value || null })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 transition"
                    >
                      <option value="">— Clonar voz nueva (automática) —</option>
                      {vocesTotales.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.nombre} ({v.genero === 'M' ? 'M' : v.genero === 'F' ? 'F' : 'X'}, {v.edad}) — {v.banco}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">Emoción / Tono</label>
                    <div className="flex flex-wrap gap-1">
                      {EMOCIONES.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => onChange(s.id, { emocion: e.id })}
                          className={`px-2 py-0.5 text-[11px] rounded-md transition-colors ${
                            s.emocion === e.id
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                              : 'text-zinc-400 border border-slate-800 hover:text-zinc-200 hover:border-slate-600'
                          }`}
                        >
                          {e.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="flex justify-between text-[11px] font-medium text-zinc-400 mb-1">
                        Velocidad <span className="font-mono text-indigo-300">{s.velocidad.toFixed(2)}x</span>
                      </label>
                      <input
                        type="range"
                        min={0.5}
                        max={1.5}
                        step={0.05}
                        value={s.velocidad}
                        onChange={(e) => onChange(s.id, { velocidad: Number(e.target.value) })}
                        className="w-full accent-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-[11px] font-medium text-zinc-400 mb-1">
                        Volumen <span className="font-mono text-indigo-300">{Math.round(s.volumen * 100)}%</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={s.volumen}
                        onChange={(e) => onChange(s.id, { volumen: Number(e.target.value) })}
                        className="w-full accent-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {speakers.some((s) => s.vozBanco) && (
        <div className="px-4 py-2.5 border-t border-slate-800 text-[11px] text-zinc-500 flex items-center gap-1.5">
          <RotateCcw size={11} />
          Los cambios de voz se aplican al regenerar cada clip.
        </div>
      )}
    </div>
  );
}
