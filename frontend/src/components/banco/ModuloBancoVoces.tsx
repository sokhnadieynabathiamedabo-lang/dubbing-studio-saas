import { useRef, useState } from 'react';
import { Mic, Plus, Upload, UserPlus, AudioLines, Loader2, CheckCircle2, X, Film, Users } from 'lucide-react';
import { useStore } from '../../store';
import type { VoiceBank, VoiceBankVoice } from '../../types';
import { duracionCorta, iniciales, colorSpeaker, uid } from '../../lib/format';
import { codigoIdioma } from '../../lib/languages';
import { apiUrl } from '../../lib/api';
import LanguageSelect from '../shared/LanguageSelect';

type Vista = 'lista' | 'episodio' | 'manual';

function AudioMiniPlayer({ nombre, duracion, audioUrl }: { nombre: string; duracion: number; audioUrl?: string }) {
  const [sonando, setSonando] = useState(false);
  const ref = useRef<HTMLAudioElement>(null);
  const { api } = useStore();
  const source = audioUrl?.trim() ? apiUrl(api?.baseUrl ?? '', audioUrl) : '';
  const toggle = () => {
    const audio = ref.current;
    if (!audio || !source) {
      setSonando((s) => !s);
      return;
    }
    if (audio.paused) {
      audio.play().catch(() => setSonando(false));
    } else {
      audio.pause();
    }
  };
  return (
    <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2">
      <audio ref={ref} src={source || undefined} onPlay={() => setSonando(true)} onPause={() => setSonando(false)} onEnded={() => setSonando(false)} />
      <button
        onClick={toggle}
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${sonando ? 'bg-emerald-500 text-zinc-950' : 'bg-slate-800 text-zinc-300 hover:bg-slate-700'}`}
        title="Reproducir muestra de referencia"
      >
        {sonando ? <span className="flex gap-[2px] items-end h-3"><span className="w-[2px] h-2 bg-emerald-300 animate-pulse" /><span className="w-[2px] h-3 bg-emerald-300 animate-pulse [animation-delay:150ms]" /><span className="w-[2px] h-1.5 bg-emerald-300 animate-pulse [animation-delay:300ms]" /></span> : <AudioLines size={13} />}
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-zinc-300 truncate">{nombre}</p>
        <div className="h-0.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
          <div className={`h-full bg-emerald-500/70 rounded-full transition-all duration-[3000ms] ${sonando ? 'w-full' : 'w-0'}`} />
        </div>
      </div>
      <span className="text-[10px] font-mono text-zinc-500 shrink-0">{duracionCorta(duracion)}</span>
    </div>
  );
}

function TarjetaBanco({ banco }: { banco: VoiceBank }) {
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const { api, renombrarBanco, usandoDemo } = useStore();

  const guardarNombres = async () => {
    if (Object.keys(nombres).length === 0) return;
    renombrarBanco(banco.id, nombres);
    if (api && !usandoDemo) {
      try {
        await api.renombrarBanco(banco.id, nombres);
      } catch { /* se reintenta al cambiar de nuevo */ }
    }
    setNombres({});
  };

  return (
    <div className="bg-zinc-950 border border-slate-800 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/40">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
            <Users size={16} className="text-indigo-300" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">{banco.nombre_serie}</h3>
            <p className="text-[11px] text-zinc-500">{banco.voces.length} voces · destino {codigoIdioma(banco.idioma_destino)} · desde {banco.creado}</p>
          </div>
        </div>
      </div>
      <div className="p-3 grid md:grid-cols-2 gap-2.5">
        {banco.voces.map((v, i) => {
          const c = colorSpeaker(i);
          return (
            <div key={v.id} className={`rounded-lg border p-3 space-y-2 ${c.border} bg-zinc-950`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-full ${c.solid} flex items-center justify-center text-[11px] font-semibold text-white shrink-0`}>
                  {iniciales(v.nombre || '?')}
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    defaultValue={v.nombre}
                    onChange={(e) => {
                      setNombres((prev) => ({ ...prev, [v.id]: e.target.value }));
                    }}
                    onBlur={guardarNombres}
                    className="w-full bg-transparent text-sm font-medium text-zinc-100 border-b border-transparent hover:border-slate-700 focus:border-indigo-500 focus:outline-none transition pb-0.5"
                  />
                  <p className="text-[11px] text-zinc-500">
                    {v.genero === 'M' ? 'Masculino' : v.genero === 'F' ? 'Femenino' : 'Sin especificar'} · {v.edad}
                  </p>
                </div>
              </div>
              <AudioMiniPlayer nombre={`Muestra limpia — ${v.duracion}s`} duracion={v.duracion} audioUrl={v.audioUrl} />
              <p className="text-[11px] text-zinc-500 italic bg-slate-950/60 rounded-md px-2.5 py-1.5 border border-slate-800/60 leading-relaxed line-clamp-2">
                {v.transcripcion}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CrearDesdeEpisodio({ onCerrar }: { onCerrar: () => void }) {
  const { api, ajustes, agregarBanco, usandoDemo } = useStore();
  const [video, setVideo] = useState<File | null>(null);
  const [nombre, setNombre] = useState('');
  const [idioma, setIdioma] = useState('es-419');
  const [pct, setPct] = useState(0);
  const [estado, setEstado] = useState<'form' | 'subiendo' | 'extrayendo' | 'listo'>('form');
  const [error, setError] = useState('');

  const crear = async () => {
    if (!video || !nombre.trim()) return;
    setError('');
    if (!api || usandoDemo) {
      setEstado('extrayendo');
      setTimeout(() => {
        agregarBanco({
          id: uid('vb'),
          nombre_serie: nombre.trim(),
          idioma_destino: idioma,
          creado: new Date().toISOString().slice(0, 10),
          voces: [
            { id: uid('voz'), nombre: 'Actor Principal', genero: 'M', edad: '30 años', duracion: 30, transcripcion: 'Muestra extraída automáticamente del episodio subido (demo).' },
            { id: uid('voz'), nombre: 'Actriz de Reparto', genero: 'F', edad: '25 años', duracion: 26, transcripcion: 'Segunda voz detectada por diarización (demo).' },
          ],
        });
        setEstado('listo');
      }, 2200);
      return;
    }
    setEstado('subiendo');
    try {
      const fd = new FormData();
      fd.append('video_latino', video);
      fd.append('nombre_serie', nombre.trim());
      fd.append('hf_token', ajustes.hfToken);
      fd.append('idioma_destino', idioma);
      const res = await api.uploadConProgreso<{ serie_id: string }>('/api/voice-bank/crear', fd, setPct);
      setEstado('extrayendo');
      const banco = (await api.getVoiceBanks()).find((item) => item.id === res.serie_id);
      agregarBanco(banco ?? {
        id: res.serie_id,
        nombre_serie: nombre.trim(),
        idioma_destino: idioma,
        creado: new Date().toISOString().slice(0, 10),
        voces: [],
      });
      setEstado('listo');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el banco en el servidor.');
      setEstado('form');
    }
  };

  return (
    <div className="bg-zinc-950 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Film size={17} className="text-indigo-400" />
          <h3 className="font-semibold text-zinc-100 text-sm">Opción A — Extraer voces de un episodio doblado</h3>
        </div>
        <button onClick={onCerrar} className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-slate-800 transition-colors"><X size={16} /></button>
      </div>
      <p className="text-xs text-zinc-500">
        Sube un episodio ya doblado en el idioma destino. La IA separa y diariza las voces, extrae las muestras limpias de cada actor y las deja listas en el banco.
      </p>

      {estado === 'listo' ? (
        <div className="text-center py-6">
          <CheckCircle2 size={36} className="text-emerald-400 mx-auto mb-2" />
          <p className="text-sm text-zinc-200">¡Banco "{nombre}" creado!</p>
          <p className="text-xs text-zinc-500 mt-1">Las voces extraídas ya están disponibles para asignar en el Estudio.</p>
          <button onClick={onCerrar} className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm text-white transition-colors">Volver al banco</button>
        </div>
      ) : estado === 'subiendo' || estado === 'extrayendo' ? (
        <div className="py-6 space-y-3">
          <div className="flex items-center justify-center gap-2 text-sm text-zinc-300">
            <Loader2 size={16} className="animate-spin text-indigo-400" />
            {estado === 'subiendo' ? `Subiendo episodio… ${pct}%` : 'Extrayendo muestras limpias y diarizando…'}
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden max-w-sm mx-auto">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${estado === 'extrayendo' ? 100 : pct}%` }} />
          </div>
        </div>
      ) : (
        <>
          <label className="cursor-pointer rounded-xl border-2 border-dashed border-slate-700 hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-all flex flex-col items-center py-6">
            <Upload size={22} className="text-zinc-500 mb-2" />
            <span className="text-sm text-zinc-300">{video ? video.name : 'Arrastra o elige el episodio doblado (MP4/MKV)'}</span>
            <input type="file" accept="video/*" hidden onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
          </label>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Nombre de la serie / cliente</label>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Sakura Blade" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-indigo-500 transition" />
            </div>
            <LanguageSelect label="Idioma destino del banco" value={idioma} onChange={setIdioma} />
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
          <div className="flex justify-end">
            <button onClick={crear} disabled={!video || !nombre.trim()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white transition-colors">
              <Mic size={15} /> Extraer voces con IA
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function CrearVozManual({ onCerrar }: { onCerrar: () => void }) {
  const { agregarBanco, bancos } = useStore();
  const [nombre, setNombre] = useState('');
  const [serie, setSerie] = useState(bancos[0]?.id ?? '__nueva');
  const [nuevaSerie, setNuevaSerie] = useState('');
  const [genero, setGenero] = useState<'M' | 'F' | 'X'>('M');
  const [edad, setEdad] = useState('30 años');
  const [muestra, setMuestra] = useState<File | null>(null);
  const [listo, setListo] = useState(false);

  const crear = () => {
    if (!nombre.trim() || !muestra) return;
    const voz: VoiceBankVoice = {
      id: uid('voz'),
      nombre: nombre.trim(),
      genero,
      edad,
      duracion: Math.max(5, Math.round(muestra.size / 48000)),
      transcripcion: 'Muestra subida manualmente por el usuario.',
      audioUrl: URL.createObjectURL(muestra),
    };
    if (serie === '__nueva') {
      agregarBanco({ id: uid('vb'), nombre_serie: nuevaSerie.trim() || 'Serie sin nombre', idioma_destino: 'es-419', creado: new Date().toISOString().slice(0, 10), voces: [voz] });
    } else {
      // añadir a banco existente vía renombrar no aplica; se agrega como banco propio de 1 voz
      const base = bancos.find((b) => b.id === serie);
      agregarBanco({ id: uid('vb'), nombre_serie: base?.nombre_serie ?? 'Banco', idioma_destino: base?.idioma_destino ?? 'es-419', creado: new Date().toISOString().slice(0, 10), voces: [voz] });
    }
    setListo(true);
  };

  return (
    <div className="bg-zinc-950 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserPlus size={17} className="text-emerald-400" />
          <h3 className="font-semibold text-zinc-100 text-sm">Opción B — Subir muestras individuales (.WAV / .MP3)</h3>
        </div>
        <button onClick={onCerrar} className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-slate-800 transition-colors"><X size={16} /></button>
      </div>

      {listo ? (
        <div className="text-center py-6">
          <CheckCircle2 size={36} className="text-emerald-400 mx-auto mb-2" />
          <p className="text-sm text-zinc-200">Actor "{nombre}" añadido al banco.</p>
          <button onClick={onCerrar} className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm text-white transition-colors">Listo</button>
        </div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Nombre real del actor / personaje</label>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Kenji Hara" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Serie / cliente</label>
              <select value={serie} onChange={(e) => setSerie(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500 transition">
                <option value="__nueva">+ Nueva serie…</option>
                {bancos.map((b) => <option key={b.id} value={b.id}>{b.nombre_serie}</option>)}
              </select>
              {serie === '__nueva' && (
                <input value={nuevaSerie} onChange={(e) => setNuevaSerie(e.target.value)} placeholder="Nombre de la nueva serie" className="w-full mt-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition" />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Género</label>
              <div className="flex gap-1.5">
                {([['M', 'Masculino'], ['F', 'Femenino'], ['X', 'Neutro']] as const).map(([g, l]) => (
                  <button key={g} onClick={() => setGenero(g)} className={`flex-1 px-2 py-1.5 text-xs rounded-lg transition-colors ${genero === g ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40' : 'text-zinc-400 border border-slate-800 hover:border-slate-600'}`}>{l}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Edad aparente</label>
              <input value={edad} onChange={(e) => setEdad(e.target.value)} placeholder="Ej. 28 años" className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition" />
            </div>
          </div>

          <label className="cursor-pointer rounded-xl border-2 border-dashed border-slate-700 hover:border-emerald-500/60 hover:bg-emerald-500/5 transition-all flex items-center justify-center gap-3 py-5">
            <Upload size={18} className="text-zinc-500" />
            <span className="text-sm text-zinc-300">{muestra ? muestra.name : 'Sube la muestra de voz limpia (.WAV / .MP3)'}</span>
            <input type="file" accept=".wav,.mp3,audio/*" hidden onChange={(e) => setMuestra(e.target.files?.[0] ?? null)} />
          </label>

          <div className="flex justify-end">
            <button onClick={crear} disabled={!nombre.trim() || !muestra} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white transition-colors">
              <UserPlus size={15} /> Crear actor
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function ModuloBancoVoces() {
  const { bancos } = useStore();
  const [vista, setVista] = useState<Vista>('lista');

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Banco de Voces</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Bibliotecas de voces permanentes por serie o cliente</p>
        </div>
        {vista === 'lista' && (
          <div className="flex gap-2">
            <button onClick={() => setVista('episodio')} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition-colors">
              <Film size={15} /> Desde episodio
            </button>
            <button onClick={() => setVista('manual')} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white transition-colors">
              <Plus size={15} /> Voz manual
            </button>
          </div>
        )}
      </div>

      {vista === 'episodio' && <CrearDesdeEpisodio onCerrar={() => setVista('lista')} />}
      {vista === 'manual' && <CrearVozManual onCerrar={() => setVista('lista')} />}

      {vista === 'lista' && (
        <div className="space-y-4">
          {bancos.length === 0 && (
            <div className="text-center py-16 text-zinc-600 border border-dashed border-slate-800 rounded-xl">
              <Mic size={28} className="mx-auto mb-3 opacity-50" />
              <p className="text-sm">Aún no hay bancos de voces. Crea uno desde un episodio doblado o subiendo muestras.</p>
            </div>
          )}
          {bancos.map((b) => <TarjetaBanco key={b.id} banco={b} />)}
        </div>
      )}
    </div>
  );
}
