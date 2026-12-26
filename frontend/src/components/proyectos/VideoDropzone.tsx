import { useCallback, useRef, useState } from 'react';
import { UploadCloud, FileText, X, Loader2, CheckCircle2 } from 'lucide-react';

interface Props {
  video: File | null;
  subtitulo: File | null;
  onVideo: (f: File | null) => void;
  onSubtitulo: (f: File | null) => void;
}

const VIDEO_OK = ['video/mp4', 'video/x-matroska', 'video/quicktime', 'video/x-msvideo'];

export default function VideoDropzone({ video, subtitulo, onVideo, onSubtitulo }: Props) {
  const [drag, setDrag] = useState(false);
  const inputVideo = useRef<HTMLInputElement>(null);
  const inputSub = useRef<HTMLInputElement>(null);

  const soltar = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const files = Array.from(e.dataTransfer.files);
      const vid = files.find((f) => VIDEO_OK.includes(f.type) || /\.(mp4|mkv|mov|avi)$/i.test(f.name));
      if (vid) onVideo(vid);
      const sub = files.find((f) => /\.(srt|vtt)$/i.test(f.name));
      if (sub) onSubtitulo(sub);
    },
    [onVideo, onSubtitulo]
  );

  return (
    <div className="space-y-3">
      <input ref={inputVideo} type="file" accept="video/mp4,video/x-matroska,video/quicktime,.mp4,.mkv,.mov,.avi" hidden onChange={(e) => onVideo(e.target.files?.[0] ?? null)} />
      <input ref={inputSub} type="file" accept=".srt,.vtt" hidden onChange={(e) => onSubtitulo(e.target.files?.[0] ?? null)} />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={soltar}
        onClick={() => inputVideo.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed transition-all flex flex-col items-center justify-center py-8 px-4 text-center ${
          drag
            ? 'border-indigo-500 bg-indigo-500/10'
            : video
              ? 'border-emerald-500/50 bg-emerald-500/5'
              : 'border-slate-700 hover:border-slate-600 hover:bg-slate-900/50'
        }`}
      >
        {video ? (
          <>
            <CheckCircle2 size={30} className="text-emerald-400 mb-2" />
            <p className="text-sm font-medium text-zinc-100 max-w-full truncate px-2">{video.name}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{(video.size / 1024 / 1024).toFixed(1)} MB — clic para cambiar</p>
          </>
        ) : (
          <>
            <UploadCloud size={30} className={`mb-2 ${drag ? 'text-indigo-400' : 'text-zinc-500'}`} />
            <p className="text-sm text-zinc-300">Arrastra tu video aquí o haz clic para elegirlo</p>
            <p className="text-xs text-zinc-600 mt-1">MP4 · MKV · MOV — sin límite de duración</p>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputSub.current?.click()}
          className="flex-1 flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-zinc-300 hover:border-slate-700 transition"
        >
          {subtitulo ? <FileText size={14} className="text-emerald-400 shrink-0" /> : <FileText size={14} className="text-zinc-500 shrink-0" />}
          <span className="truncate">{subtitulo ? subtitulo.name : 'Subtítulos opcional (.SRT / .VTT)'}</span>
        </button>
        {subtitulo && (
          <button
            type="button"
            onClick={() => onSubtitulo(null)}
            className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-slate-800 transition"
            title="Quitar subtítulos"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export function UploadProgress({ pct, fase }: { pct: number; fase: string }) {
  return (
    <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-lg px-4 py-3">
      <Loader2 size={16} className="animate-spin text-indigo-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-zinc-300 truncate">{fase}</span>
          <span className="text-indigo-300 font-mono">{pct}%</span>
        </div>
        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
