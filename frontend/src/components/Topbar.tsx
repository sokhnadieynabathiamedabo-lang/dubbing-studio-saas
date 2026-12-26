import { Activity, Settings } from 'lucide-react';
import { useStore } from '../store';

export default function Topbar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { conexion, ping, proyectos, proyectoActivo, setProyectoActivo, usandoDemo } = useStore();

  const estadoColor =
    conexion === 'online' ? 'text-emerald-400' : conexion === 'checking' ? 'text-amber-400' : 'text-rose-400';
  const estadoTexto =
    conexion === 'online' ? `Conectado${ping != null ? ` · ${ping}ms` : ''}` : conexion === 'checking' ? 'Verificando…' : 'Sin servidor (Demo)';

  return (
    <header className="fixed top-0 left-0 right-0 h-14 z-40 flex items-center gap-4 px-4 bg-zinc-950/90 backdrop-blur border-b border-slate-800">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center">
          <Activity size={17} className="text-white" />
        </div>
        <span className="font-semibold tracking-tight text-zinc-100">
          VoxStudio <span className="text-indigo-400">AI</span>
        </span>
      </div>

      <div className="hidden md:block h-6 w-px bg-slate-800" />

      <select
        value={proyectoActivo?.id ?? ''}
        onChange={(e) => setProyectoActivo(e.target.value)}
        className="max-w-[280px] bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500 transition truncate"
      >
        {proyectos.length === 0 && <option value="">Sin proyectos</option>}
        {proyectos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.titulo}
          </option>
        ))}
      </select>

      <div className="flex-1" />

      {usandoDemo && (
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
          Modo Demo
        </span>
      )}

      <div className={`flex items-center gap-1.5 text-xs font-medium ${estadoColor}`} title="Estado del servidor GPU">
        <span className={`relative flex h-2 w-2`}>
          <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${conexion === 'online' ? 'animate-ping bg-emerald-400' : ''} ${conexion === 'online' ? 'bg-emerald-400' : conexion === 'checking' ? 'bg-amber-400' : 'bg-rose-400'}`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${conexion === 'online' ? 'bg-emerald-400' : conexion === 'checking' ? 'bg-amber-400' : 'bg-rose-400'}`} />
        </span>
        {estadoTexto}
      </div>

      <button
        onClick={onOpenSettings}
        className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-slate-800 transition-colors"
        title="Configuración"
      >
        <Settings size={18} />
      </button>
    </header>
  );
}
