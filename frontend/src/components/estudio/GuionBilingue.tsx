import { Play, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
import type { DialogueLine, Speaker } from '../../types';
import { timecode, silabas, colorSpeaker } from '../../lib/format';
import { useStore } from '../../store';
import { useState } from 'react';

interface Props {
  lineas: DialogueLine[];
  speakers: Speaker[];
  tiempo: number;
  lineaSeleccionada: string | null;
  onSeleccionar: (id: string) => void;
  onEditarTexto: (id: string, texto: string) => void;
  onPlayLinea: (ln: DialogueLine) => void;
  onRegenerar: (id: string) => void;
}

function LineaGuion({
  ln,
  speaker,
  color,
  activa,
  seleccionada,
  onSeleccionar,
  onEditarTexto,
  onPlayLinea,
  onRegenerar,
}: {
  ln: DialogueLine;
  speaker?: Speaker;
  color: ReturnType<typeof colorSpeaker>;
  activa: boolean;
  seleccionada: boolean;
  onSeleccionar: () => void;
  onEditarTexto: (t: string) => void;
  onPlayLinea: () => void;
  onRegenerar: () => void;
}) {
  const sOrig = silabas(ln.texto_original);
  const sDest = silabas(ln.texto_destino);
  const desfase = sDest - sOrig;
  const desync = Math.abs(desfase) > Math.max(2, sOrig * 0.25);

  return (
    <div
      onClick={onSeleccionar}
      className={`rounded-lg border px-3 py-2.5 cursor-pointer transition-all ${
        seleccionada
          ? 'border-rose-500/50 bg-rose-500/5'
          : activa
            ? 'border-indigo-500/50 bg-indigo-500/5'
            : 'border-slate-800 hover:border-slate-700 bg-zinc-950'
      }`}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-mono text-zinc-500 bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5">{timecode(ln.inicio)}</span>
        <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${color.bg} ${color.text}`}>{speaker?.nombre ?? ln.personaje}</span>
        <span
          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
            desync ? 'bg-amber-500/10 border-amber-500/40 text-amber-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
          title="Sílabas original vs destino — controla el lip-sync"
        >
          {sOrig} → {sDest} sil.
        </span>
        <div className="flex-1" />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPlayLinea();
          }}
          className="p-1.5 rounded-md text-zinc-400 hover:text-emerald-300 hover:bg-slate-800 transition-colors"
          title="Reproducir solo esta línea"
        >
          <Play size={13} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRegenerar();
          }}
          disabled={ln.estado === 'regenerando'}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium text-indigo-300 hover:bg-indigo-500/15 disabled:opacity-50 transition-colors"
          title="Regenerar solo este fragmento (~2s en servidor)"
        >
          {ln.estado === 'regenerando' ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          {ln.estado === 'regenerando' ? 'Generando…' : 'Regenerar'}
        </button>
        {ln.estado === 'generado' && !desync && <CheckCircle2 size={12} className="text-emerald-400" />}
      </div>

      <div className="grid md:grid-cols-2 gap-2 mt-2">
        <p className="text-xs text-zinc-500 leading-relaxed italic bg-slate-950/60 rounded-md px-2.5 py-2 border border-slate-800/60">
          {ln.texto_original}
        </p>
        <textarea
          value={ln.texto_destino}
          onChange={(e) => onEditarTexto(e.target.value)}
          rows={2}
          onClick={(e) => e.stopPropagation()}
          placeholder="Traducción doblada…"
          className="text-xs text-zinc-100 leading-relaxed bg-slate-950 rounded-md px-2.5 py-2 border border-slate-800 focus:outline-none focus:border-indigo-500 resize-none transition"
        />
      </div>
    </div>
  );
}

export default function GuionBilingue({ lineas, speakers, tiempo, lineaSeleccionada, onSeleccionar, onEditarTexto, onPlayLinea, onRegenerar }: Props) {
  const activa = lineas.find((l) => tiempo >= l.inicio && tiempo <= l.fin)?.id ?? null;

  return (
    <div className="flex flex-col bg-zinc-950 border border-slate-800 rounded-xl overflow-hidden flex-1 min-h-[220px]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
        <h3 className="text-sm font-semibold text-zinc-100">Guion Bilingüe Sincronizado</h3>
        <span className="text-xs text-zinc-500">{lineas.length} líneas · sincronizado con el cabezal</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {lineas.length === 0 && (
          <p className="text-xs text-zinc-600 text-center py-8">El guion aparecerá aquí tras la diarización y adaptación.</p>
        )}
        {lineas.map((ln) => {
          const idx = speakers.findIndex((s) => s.id === ln.personaje);
          return (
            <LineaGuion
              key={ln.id}
              ln={ln}
              speaker={speakers[idx]}
              color={colorSpeaker(idx >= 0 ? idx : 0)}
              activa={activa === ln.id}
              seleccionada={lineaSeleccionada === ln.id}
              onSeleccionar={() => onSeleccionar(ln.id)}
              onEditarTexto={(t) => onEditarTexto(ln.id, t)}
              onPlayLinea={() => onPlayLinea(ln)}
              onRegenerar={() => onRegenerar(ln.id)}
            />
          );
        })}
      </div>
    </div>
  );
}
