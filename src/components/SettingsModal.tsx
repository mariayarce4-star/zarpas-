import { Gauge, Monitor, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { DifficultyMode, GameSettings, GraphicsQuality } from '../game/types';

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'medio',
  masterVolume: 0.78,
  sfxEnabled: true,
  musicEnabled: true,
  graphicsQuality: 'alta',
  shadowsEnabled: true,
  brightness: 1.12,
  fovOffset: 0,
};

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const DIFFICULTY_INFO: Record<DifficultyMode, { label: string; desc: string }> = {
  facil: {
    label: 'Fácil',
    desc: '7 vidas · Meteoros lentos · Escudo se recarga rápido',
  },
  medio: {
    label: 'Medio',
    desc: '5 vidas · Velocidad equilibrada · Aventura clásica',
  },
  dificil: {
    label: 'Difícil',
    desc: '3 vidas · Lluvia veloz de meteoros · Desafío intenso',
  },
};

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  baja: 'Baja (Ahorro)',
  media: 'Media',
  alta: 'Alta',
};

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const update = (patch: Partial<GameSettings>) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    onChange({ ...settings, ...patch });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-xl font-bold text-white">Configuración del Juego</h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar configuración"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-6 overflow-y-auto p-5">
          {/* 1. Modo de Juego (Dificultad) */}
          <section>
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Gauge className="h-4 w-4" />
              <span>Modo de Juego</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(['facil', 'medio', 'dificil'] as DifficultyMode[]).map((mode) => {
                const active = settings.difficulty === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => update({ difficulty: mode })}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-sm font-bold transition ${
                      active
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {DIFFICULTY_INFO[mode].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-300">{DIFFICULTY_INFO[settings.difficulty].desc}</p>
          </section>

          <div className="h-px bg-white/10" />

          {/* 2. Sonido Clásico 90s–2001 */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                <Volume2 className="h-4 w-4" />
                <span>Sonido Retro (80s–2001)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playBoing(true);
                }}
                className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Probar Boing 80s</span>
              </button>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Volumen general</span>
                <span className="font-mono-num text-white">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                onChange={(e) =>
                  update({ masterVolume: Number(e.target.value) / 100 })
                }
                className="h-2 w-full cursor-pointer accent-amber-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => update({ sfxEnabled: !settings.sfxEnabled })}
                className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  settings.sfxEnabled
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/15 bg-slate-900 text-slate-400'
                }`}
              >
                <span>Efectos de acciones</span>
                <span>{settings.sfxEnabled ? 'Activados' : 'Desactivados'}</span>
              </button>

              <button
                type="button"
                onClick={() => update({ musicEnabled: !settings.musicEnabled })}
                className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  settings.musicEnabled
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/15 bg-slate-900 text-slate-400'
                }`}
              >
                <span>Música retro de aventura</span>
                <span>{settings.musicEnabled ? 'Activada' : 'Desactivada'}</span>
              </button>
            </div>
          </section>

          <div className="h-px bg-white/10" />

          {/* 3. Imagen y Cámara */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Monitor className="h-4 w-4" />
              <span>Imagen y Cámara</span>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-slate-300">Calidad visual</div>
              <div className="grid grid-cols-3 gap-2">
                {(['baja', 'media', 'alta'] as GraphicsQuality[]).map((q) => {
                  const active = settings.graphicsQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => update({ graphicsQuality: q })}
                      className={`min-h-[42px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                          : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {QUALITY_LABELS[q]}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => update({ shadowsEnabled: !settings.shadowsEnabled })}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                settings.shadowsEnabled && settings.graphicsQuality !== 'baja'
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-slate-900 text-slate-400'
              }`}
            >
              <span>Sombras en tiempo real</span>
              <span>
                {settings.graphicsQuality === 'baja'
                  ? 'Desactivadas (Calidad Baja)'
                  : settings.shadowsEnabled
                  ? 'Activadas'
                  : 'Desactivadas'}
              </span>
            </button>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Brillo de iluminación</span>
                <span className="font-mono-num text-white">
                  {Math.round(settings.brightness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={145}
                value={Math.round(settings.brightness * 100)}
                onChange={(e) =>
                  update({ brightness: Number(e.target.value) / 100 })
                }
                className="h-2 w-full cursor-pointer accent-emerald-400"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Amplitud de cámara</span>
                <span className="font-mono-num text-white">
                  {settings.fovOffset >= 0 ? `+${settings.fovOffset}°` : `${settings.fovOffset}°`}
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={10}
                step={1}
                value={settings.fovOffset}
                onChange={(e) => update({ fovOffset: Number(e.target.value) })}
                className="h-2 w-full cursor-pointer accent-sky-400"
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onChange(DEFAULT_SETTINGS);
            }}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restablecer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playBoing(true);
              onClose();
            }}
            className="min-h-[42px] rounded-xl bg-amber-500 px-6 py-2 font-display text-sm font-bold text-slate-950 transition hover:bg-amber-400"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
