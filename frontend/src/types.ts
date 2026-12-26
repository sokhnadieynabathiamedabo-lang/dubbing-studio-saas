export type ConnectionStatus = 'checking' | 'online' | 'offline';

export type EstadoProyecto = 'procesando' | 'listo' | 'error';

export type Emocion = 'neutro' | 'epico' | 'triste' | 'susurro' | 'alegre';

export interface Speaker {
  id: string;
  nombre: string;
  vozBanco: string | null;
  emocion: Emocion;
  velocidad: number;
  volumen: number;
}

export interface DialogueLine {
  id: string;
  inicio: number;
  fin: number;
  personaje: string;
  texto_original: string;
  texto_destino: string;
  emocion: Emocion;
  velocidad: number;
  estado: 'pendiente' | 'generado' | 'regenerando';
}

export interface Project {
  id: string;
  titulo: string;
  idioma_origen: string;
  idioma_destino: string;
  serie_id: string | null;
  estado: EstadoProyecto;
  fase: number;
  progreso: number;
  duracion: number;
  videoUrl?: string;
  subtituloNombre?: string;
  creado: string;
  meVol: number;
  autoDucking: number;
  speakers: Speaker[];
  lineas: DialogueLine[];
}

export interface VoiceBankVoice {
  id: string;
  nombre: string;
  genero: 'M' | 'F' | 'X';
  edad: string;
  duracion: number;
  transcripcion: string;
  audioUrl?: string;
}

export interface VoiceBank {
  id: string;
  nombre_serie: string;
  idioma_destino: string;
  voces: VoiceBankVoice[];
  creado: string;
}

export type ModuloId = 'proyectos' | 'estudio' | 'banco' | 'exportar';

export type FormatoExport = 'mp4' | 'mkv' | 'stems';
