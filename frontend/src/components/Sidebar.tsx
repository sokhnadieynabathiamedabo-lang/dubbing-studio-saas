import { Clapperboard, Layers, Mic, Download } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModuloId } from '../types';
import { useStore } from '../store';

const ITEMS: { id: ModuloId; icon: LucideIcon; label: string }[] = [
  { id: 'proyectos', icon: Clapperboard, label: 'Proyectos' },
  { id: 'estudio', icon: Layers, label: 'Estudio Multipista' },
  { id: 'banco', icon: Mic, label: 'Banco de Voces' },
  { id: 'exportar', icon: Download, label: 'Exportación' },
];

export default function Sidebar() {
  const { modulo, setModulo } = useStore();
  return (
    <nav className="fixed left-0 top-14 bottom-0 w-16 z-30 flex flex-col items-center gap-1.5 py-4 bg-zinc-950 border-r border-slate-800">
      {ITEMS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          onClick={() => setModulo(id)}
          title={label}
          className={`group relative w-11 h-11 flex flex-col items-center justify-center rounded-xl transition-all ${
            modulo === id
              ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40'
              : 'text-zinc-500 hover:text-zinc-200 hover:bg-slate-800/60 border border-transparent'
          }`}
        >
          <Icon size={19} />
          <span className="hidden lg:block text-[9px] mt-0.5 tracking-wide">{label.split(' ')[0]}</span>
        </button>
      ))}
    </nav>
  );
}
