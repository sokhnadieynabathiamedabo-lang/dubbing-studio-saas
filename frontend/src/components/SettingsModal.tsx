import { X, Server, KeyRound, Info } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../store';

export default function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ajustes, guardarAjustes, verificarConexion } = useStore();
  const [url, setUrl] = useState(ajustes.backendUrl);
  const [token, setToken] = useState(ajustes.hfToken);
  const [keys, setKeys] = useState(ajustes.apiKeys);

  if (!open) return null;

  const guardar = () => {
    guardarAjustes({ backendUrl: url.trim(), hfToken: token.trim(), apiKeys: keys });
    onClose();
    setTimeout(verificarConexion, 50);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-zinc-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="font-semibold text-zinc-100">Configuración</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-slate-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-300 mb-1.5">
              <Server size={15} className="text-indigo-400" /> URL del Backend FastAPI
            </label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://tu-servidor-gpu.loca.lt"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/40 transition"
            />
            <p className="mt-1.5 text-xs text-zinc-500 flex items-start gap-1.5">
              <Info size={12} className="mt-0.5 shrink-0" />
              Déjalo vacío para trabajar con datos de demostración. Se guarda en tu navegador.
            </p>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-300 mb-1.5">
              <KeyRound size={15} className="text-emerald-400" /> Token de HuggingFace
            </label>
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type="password"
              placeholder="hf_xxxxxxxxxxxx"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Necesario para clonar voces en el servidor. Nunca se envía a terceros.
            </p>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-300 mb-1.5">
              <KeyRound size={15} className="text-amber-400" /> Claves API opcionales
            </label>
            <textarea
              value={keys}
              onChange={(e) => setKeys(e.target.value)}
              rows={3}
              placeholder={'OPENAI_API_KEY=...\nELEVENLABS_KEY=...'}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 font-mono focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-5 py-4 border-t border-slate-800 bg-slate-950/50">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg text-zinc-300 hover:bg-slate-800 transition-colors">
            Cancelar
          </button>
          <button
            onClick={guardar}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            Guardar y conectar
          </button>
        </div>
      </div>
    </div>
  );
}
