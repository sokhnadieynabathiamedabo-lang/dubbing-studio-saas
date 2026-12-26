import { useState } from 'react';
import { StoreProvider, useStore } from './store';
import Topbar from './components/Topbar';
import Sidebar from './components/Sidebar';
import SettingsModal from './components/SettingsModal';
import ModuloProyectos from './components/proyectos/ModuloProyectos';
import ModuloEstudio from './components/estudio/ModuloEstudio';
import ModuloBancoVoces from './components/banco/ModuloBancoVoces';
import ModuloExportar from './components/exportar/ModuloExportar';

function Shell() {
  const { modulo } = useStore();
  const [settings, setSettings] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Topbar onOpenSettings={() => setSettings(true)} />
      <Sidebar />
      <main className="pt-14 pl-16 min-h-screen">
        <div className="p-5">
          {modulo === 'proyectos' && <ModuloProyectos />}
          {modulo === 'estudio' && <ModuloEstudio />}
          {modulo === 'banco' && <ModuloBancoVoces />}
          {modulo === 'exportar' && <ModuloExportar />}
        </div>
      </main>
      <SettingsModal open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
