import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import type { DialogueLine, Speaker } from '../../types';
import ReproductorVideo from './ReproductorVideo';
import PanelActores from './PanelActores';
import Timeline from './Timeline';
import GuionBilingue from './GuionBilingue';
import { uid } from '../../lib/format';
import { ApiError } from '../../lib/api';
import { Loader2 } from 'lucide-react';

const FASES_LABEL = ['Separando M&E', 'Diarizando personajes', 'Adaptando guion por sílabas', 'Clonando voces', 'Lip-Sync'];

export default function ModuloEstudio() {
  const { proyectoActivo, actualizarProyecto, api, usandoDemo } = useStore();
  const [tiempo, setTiempo] = useState(0);
  const [audioDoblado, setAudioDoblado] = useState(true);
  const [velocidad, setVelocidad] = useState(1);
  const [lipsync, setLipsync] = useState(false);
  const [lineaSel, setLineaSel] = useState<string | null>(null);
  const guardado = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimaFirma = useRef<Record<string, string>>({});

  useEffect(() => {
    setTiempo(0);
    setLineaSel(null);
  }, [proyectoActivo?.id]);

  // polling de estado para proyectos en proceso
  useEffect(() => {
    if (!api || !proyectoActivo || proyectoActivo.estado !== 'procesando') return;
    const id = proyectoActivo.id;
    const iv = setInterval(async () => {
      try {
        const st = await api.estadoProyecto(id);
        actualizarProyecto(id, st);
      } catch {
        /* reintenta */
      }
    }, 3000);
    return () => clearInterval(iv);
  }, [api, proyectoActivo?.id, proyectoActivo?.estado, actualizarProyecto]);

  if (!proyectoActivo) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24">
        <p className="text-zinc-500">Crea o selecciona un proyecto para abrir el Estudio Multipista.</p>
      </div>
    );
  }

  const p = proyectoActivo;

  const patchSpeaker = (id: string, patch: Partial<Speaker>) => {
    actualizarProyecto(p.id, { speakers: p.speakers.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  };

  const moverLinea = (id: string, inicio: number, fin: number) => {
    actualizarProyecto(p.id, { lineas: p.lineas.map((l) => (l.id === id ? { ...l, inicio, fin } : l)) });
    programarGuardado(id, inicio, fin);
  };

  const editarTexto = (id: string, texto: string) => {
    actualizarProyecto(p.id, { lineas: p.lineas.map((l) => (l.id === id ? { ...l, texto_destino: texto } : l)) });
    programarGuardado(id);
  };

  const programarGuardado = (lineaId: string, inicio?: number, fin?: number) => {
    if (!api || usandoDemo) return;
    if (guardado.current) clearTimeout(guardado.current);
    guardado.current = setTimeout(() => {
      const ln = p.lineas.find((l) => l.id === lineaId);
      if (!ln) return;
      const firma = `${ln.texto_destino}|${inicio ?? ln.inicio}|${fin ?? ln.fin}`;
      if (ultimaFirma.current[lineaId] === firma) return;
      ultimaFirma.current[lineaId] = firma;
      api
        .actualizarLinea({
          proyecto_id: p.id,
          linea_id: lineaId,
          texto_destino: ln.texto_destino,
          inicio: inicio ?? ln.inicio,
          fin: fin ?? ln.fin,
          personaje: ln.personaje,
          emocion: ln.emocion,
          velocidad: ln.velocidad,
          serie_id: p.serie_id,
        })
        .catch((e) => {
          if (e instanceof ApiError) console.warn('Guardado de línea falló:', e.message);
        });
    }, 600);
  };

  const regenerar = (id: string) => {
    actualizarProyecto(p.id, {
      lineas: p.lineas.map((l) => (l.id === id ? { ...l, estado: 'regenerando' } : l)),
    });
    setTimeout(() => {
      actualizarProyecto(p.id, {
        lineas: (usandoDemo ? p.lineas : p.lineas).map((l) => (l.id === id ? { ...l, estado: 'generado' } : l)),
      });
    }, 2000);
  };

  const playLinea = (ln: DialogueLine) => {
    setTiempo(ln.inicio);
    setLineaSel(ln.id);
  };

  if (p.estado === 'procesando') {
    return (
      <div className="max-w-lg mx-auto text-center py-24">
        <Loader2 size={40} className="animate-spin text-indigo-400 mx-auto mb-4" />
        <h2 className="font-semibold text-zinc-100">{p.titulo}</h2>
        <p className="text-sm text-zinc-400 mt-1">Fase {p.fase}/5: {FASES_LABEL[p.fase - 1]}…</p>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-4">
          <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${p.progreso}%` }} />
        </div>
        <p className="text-xs font-mono text-indigo-300 mt-1.5">{p.progreso}% — actualizando cada 3 segundos</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-[1600px] mx-auto">
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-3">
        <ReproductorVideo
          videoUrl={p.videoUrl}
          apiUrl={api?.baseUrl}
          titulo={p.titulo}
          tiempo={tiempo}
          duracion={p.duracion}
          onTiempo={setTiempo}
          audioDoblado={audioDoblado}
          onToggleAudio={() => setAudioDoblado((a) => !a)}
          velocidad={velocidad}
          onVelocidad={setVelocidad}
          lipsync={lipsync}
          onLipsync={() => setLipsync((l) => !l)}
          lipsyncDisponible
        />
        <PanelActores speakers={p.speakers} onChange={patchSpeaker} />
      </div>

      <Timeline
        duracion={p.duracion}
        tiempo={tiempo}
        onTiempo={setTiempo}
        lineas={p.lineas}
        speakers={p.speakers}
        meVol={p.meVol}
        autoDucking={p.autoDucking}
        onMeVol={(v) => actualizarProyecto(p.id, { meVol: v })}
        onAutoDucking={(v) => actualizarProyecto(p.id, { autoDucking: v })}
        onMoverLinea={moverLinea}
        onSeleccionarLinea={setLineaSel}
        lineaSeleccionada={lineaSel}
      />

      <GuionBilingue
        lineas={p.lineas}
        speakers={p.speakers}
        tiempo={tiempo}
        lineaSeleccionada={lineaSel}
        onSeleccionar={setLineaSel}
        onEditarTexto={editarTexto}
        onPlayLinea={playLinea}
        onRegenerar={regenerar}
      />

      <p className="text-[11px] text-zinc-600 text-center pb-2">
        {usandoDemo
          ? 'Modo demostración: los cambios se guardan en memoria. Conecta el servidor FastAPI para persistir y regenerar audio real.'
          : 'Los cambios en líneas y sincronización se guardan automáticamente en el servidor.'}
      </p>
    </div>
  );
}

