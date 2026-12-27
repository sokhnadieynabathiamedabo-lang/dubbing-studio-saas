import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Project, VoiceBank, ConnectionStatus, ModuloId } from './types';
import { Api } from './lib/api';
import { PROYECTOS_DEMO } from './lib/demos';
import { BANCOS_DEMO } from './lib/mock';

const LS_URL = 'voxstudio.backend_url';
const LS_TOKEN = 'voxstudio.hf_token';
const LS_APIKEYS = 'voxstudio.apikeys';

interface Ajustes {
  backendUrl: string;
  hfToken: string;
  apiKeys: string;
}

function leerAjustes(): Ajustes {
  const backendUrl = localStorage.getItem(LS_URL);
  return {
    backendUrl: backendUrl ?? (import.meta.env.DEV ? '' : window.location.origin),
    hfToken: localStorage.getItem(LS_TOKEN) ?? '',
    apiKeys: localStorage.getItem(LS_APIKEYS) ?? '',
  };
}

interface Store {
  modulo: ModuloId;
  setModulo: (m: ModuloId) => void;
  ajustes: Ajustes;
  guardarAjustes: (a: Partial<Ajustes>) => void;
  conexion: ConnectionStatus;
  ping: number | null;
  usandoDemo: boolean;
  api: Api | null;
  proyectos: Project[];
  bancos: VoiceBank[];
  proyectoActivo: Project | null;
  setProyectoActivo: (id: string) => void;
  agregarProyecto: (p: Project) => void;
  actualizarProyecto: (id: string, patch: Partial<Project>) => void;
  eliminarProyecto: (id: string) => void;
  agregarBanco: (b: VoiceBank) => void;
  renombrarBanco: (serieId: string, nombres: Record<string, string>) => void;
  verificarConexion: () => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore fuera de provider');
  return ctx;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [modulo, setModulo] = useState<ModuloId>('proyectos');
  const [ajustes, setAjustes] = useState<Ajustes>(leerAjustes);
  const [conexion, setConexion] = useState<ConnectionStatus>('checking');
  const [ping, setPing] = useState<number | null>(null);
  const [proyectos, setProyectos] = useState<Project[]>([]);
  const [bancos, setBancos] = useState<VoiceBank[]>([]);
  const [activoId, setActivoId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const api = useMemo(
    () => (ajustes.backendUrl.trim() ? new Api(ajustes.backendUrl.trim(), ajustes.hfToken) : null),
    [ajustes.backendUrl, ajustes.hfToken]
  );

  const verificarConexion = useCallback(() => {
    if (!api) {
      setConexion('offline');
      setPing(null);
      setProyectos(PROYECTOS_DEMO);
      setBancos(BANCOS_DEMO);
      setActivoId((prev) => prev ?? PROYECTOS_DEMO[0].id);
      return;
    }
    setConexion('checking');
    const t0 = performance.now();
    api
      .ping()
      .then(async (ok) => {
        setConexion(ok ? 'online' : 'offline');
        setPing(ok ? Math.round(performance.now() - t0) : null);
        if (!ok) {
          setProyectos(PROYECTOS_DEMO);
          setBancos(BANCOS_DEMO);
          setActivoId((prev) => prev ?? PROYECTOS_DEMO[0].id);
          return;
        }
        try {
          const [proyectosSrv, bancosSrv] = await Promise.all([
            api.get<Project[]>('/api/proyectos').catch(() => [] as Project[]),
            api.getVoiceBanks().catch(() => [] as VoiceBank[]),
          ]);
          const lista = Array.isArray(proyectosSrv) ? proyectosSrv : [];
          const listaBancos = Array.isArray(bancosSrv) ? bancosSrv : [];
          setProyectos(lista);
          setBancos(listaBancos);
          setActivoId((prev) => prev ?? lista[0]?.id ?? null);
          if (lista.length === 0 && listaBancos.length === 0) {
            setProyectos(PROYECTOS_DEMO);
            setBancos(BANCOS_DEMO);
            setActivoId((prev) => prev ?? PROYECTOS_DEMO[0].id);
          }
        } catch {
          setProyectos(PROYECTOS_DEMO);
          setBancos(BANCOS_DEMO);
          setActivoId((prev) => prev ?? PROYECTOS_DEMO[0].id);
        }
      })
      .catch(() => {
        setConexion('offline');
        setPing(null);
      });
  }, [api]);

  useEffect(() => {
    if (!api) {
      verificarConexion();
      if (timer.current) clearInterval(timer.current);
      return;
    }
    verificarConexion();
    timer.current = setInterval(verificarConexion, 30000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [api, verificarConexion]);

  const guardarAjustes = useCallback((a: Partial<Ajustes>) => {
    setAjustes((prev) => {
      const next = { ...prev, ...a };
      localStorage.setItem(LS_URL, next.backendUrl);
      localStorage.setItem(LS_TOKEN, next.hfToken);
      localStorage.setItem(LS_APIKEYS, next.apiKeys);
      return next;
    });
  }, []);

  const usandoDemo = conexion !== 'online';

  const value: Store = {
    modulo,
    setModulo,
    ajustes,
    guardarAjustes,
    conexion,
    ping,
    usandoDemo,
    api,
    proyectos: usandoDemo ? PROYECTOS_DEMO : proyectos,
    bancos: usandoDemo ? BANCOS_DEMO : bancos,
    proyectoActivo: (usandoDemo ? PROYECTOS_DEMO : proyectos).find((p) => p.id === activoId) ?? (usandoDemo ? PROYECTOS_DEMO : proyectos)[0] ?? null,
    setProyectoActivo: setActivoId,
    agregarProyecto: (p) => {
      setProyectos((prev) => [p, ...prev]);
      setActivoId(p.id);
    },
    actualizarProyecto: (id, patch) => {
      setProyectos((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    },
    eliminarProyecto: (id) => {
      setProyectos((prev) => prev.filter((p) => p.id !== id));
      setActivoId((prev) => (prev === id ? null : prev));
    },
    agregarBanco: (b) => setBancos((prev) => [b, ...prev]),
    renombrarBanco: (serieId, nombres) => {
      setBancos((prev) =>
        prev.map((b) =>
          b.id !== serieId
            ? b
            : { ...b, voces: b.voces.map((v) => (nombres[v.id] ? { ...v, nombre: nombres[v.id] } : v)) }
        )
      );
    },
    verificarConexion,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
