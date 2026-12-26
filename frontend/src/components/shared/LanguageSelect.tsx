import { useState } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';
import { IDIOMAS } from '../../lib/languages';
import { useStore } from '../../store';

interface Props {
  value: string;
  onChange: (code: string) => void;
  label?: string;
  placeholder?: string;
}

export default function LanguageSelect({ value, onChange, label, placeholder = 'Buscar idioma…' }: Props) {
  const { bancos } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtrados = IDIOMAS.filter((i) => i.nombre.toLowerCase().includes(query.toLowerCase()) || i.code.includes(query.toLowerCase()));
  const actual = IDIOMAS.find((i) => i.code === value);

  return (
    <div className="relative">
      {label && <label className="block text-xs font-medium text-zinc-400 mb-1.5">{label}</label>}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 hover:border-slate-700 focus:outline-none focus:border-indigo-500 transition"
      >
        <span className={actual ? '' : 'text-zinc-500'}>{actual ? actual.nombre : placeholder}</span>
        <ChevronDown size={14} className={`text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute z-50 mt-1 w-full min-w-[220px] bg-zinc-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-800">
              <Search size={13} className="text-zinc-500" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />
            </div>
            <div className="max-h-56 overflow-y-auto py-1">
              {filtrados.map((i) => (
                <button
                  key={i.code}
                  type="button"
                  onClick={() => {
                    onChange(i.code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-sm transition-colors ${
                    i.code === value ? 'bg-indigo-500/15 text-indigo-300' : 'text-zinc-300 hover:bg-slate-800'
                  }`}
                >
                  <span>{i.nombre}</span>
                  {i.code === value && <Check size={13} />}
                </button>
              ))}
              {filtrados.length === 0 && (
                <p className="px-3 py-3 text-xs text-zinc-500 text-center">Sin resultados para "{query}"</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function SerieSelect({ value, onChange }: { value: string; onChange: (id: string | null) => void }) {
  const { bancos } = useStore();
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value || null)}
      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 transition"
    >
      <option value="">Sin banco de voces (voces nuevas)</option>
      {bancos.map((b) => (
        <option key={b.id} value={b.id}>
          {b.nombre_serie} ({b.voces.length} voces)
        </option>
      ))}
    </select>
  );
}
