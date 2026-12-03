/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_SETTINGS, SettingsModal } from './components/SettingsModal';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/GameEngine';
import { UNIVERSES } from './game/levels';
import { CameraMode, DifficultyMode, GameHudState, GameSettings, UniverseId } from './game/types';

const SETTINGS_STORAGE_KEY = 'zarpas_estelares_settings_v1';

const DIFFICULTY_LABEL: Record<DifficultyMode, string> = {
  facil: 'Fácil',
  medio: 'Medio',
  dificil: 'Difícil',
};

const INITIAL_HUD: GameHudState = {
  phase: 'title',
  universeIndex: 0,
  universeName: UNIVERSES[0].name,
  universeSubtitle: UNIVERSES[0].subtitle,
  difficulty: 'medio',
  stars: 0,
  totalUniverseStars: UNIVERSES[0].stars.length,
  totalStarsCollected: 0,
  lives: 5,
  maxLives: 5,
  inCart: false,
  cartUnlocked: false,
  shieldCharge: 100,
  deflectedCount: 0,
  cameraMode: 'forward',
  cameraLabel: 'Vista Clásica · Hacia el fondo',
  progressPct: 0,
  bannerText: null,
  muted: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 1024
  );
}

function loadSavedSettings(): GameSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resumeAfterSettings, setResumeAfterSettings] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [touchMode, setTouchMode] = useState<boolean>(() => detectTouchDevice());
  const [camOverride, setCamOverride] = useState<CameraMode | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;
    engine.applySettings(settings);

    const unlockAudio = () => {
      soundEngine.unlock(true);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const openSettings = () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    if (hud.phase === 'playing') {
      setResumeAfterSettings(true);
      engineRef.current?.setPhase('paused');
    } else {
      setResumeAfterSettings(false);
    }
    setSettingsOpen(true);
  };

  const closeSettings = () => {
    setSettingsOpen(false);
    if (resumeAfterSettings) {
      setResumeAfterSettings(false);
      engineRef.current?.setPhase('playing');
    }
  };

  const handleToggleMute = () => {
    soundEngine.unlock();
    engineRef.current?.setMuted(!hud.muted);
  };

  const handleCameraSwitch = (mode: CameraMode | null) => {
    soundEngine.playUiClick();
    setCamOverride(mode);
    engineRef.current?.setCameraOverride(mode);
  };

  const handleVirtualInput = useCallback(
    (partial: Parameters<GameEngine['setVirtualInput']>[0]) => {
      engineRef.current?.setVirtualInput(partial);
    },
    []
  );

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#0b101d] text-white">
      {/* Dedicated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Top HUD Bar */}
      {hud.phase !== 'title' && (
        <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:gap-4 md:p-4">
          {/* Left: Universe & Stats */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 shadow-lg md:gap-4 md:px-4 md:py-2.5">
            <div>
              <div className="font-display text-sm font-bold leading-tight text-amber-300 md:text-base">
                {hud.universeName}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300 md:text-xs">
                <span className="max-w-[120px] truncate sm:max-w-none">{hud.cameraLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABEL[hud.difficulty]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-sky-300">{hud.progressPct}%</span>
              </div>
            </div>

            <div className="hidden h-7 w-px bg-white/15 sm:block" />

            {/* Stars */}
            <div className="flex items-center gap-1" title="Estrellas recolectadas">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-mono-num text-xs font-bold text-white md:text-sm">
                {hud.stars}/{hud.totalUniverseStars}
              </span>
            </div>

            {/* Lives */}
            <div className="flex items-center gap-0.5 md:gap-1" title="Vidas de Kato y Luna">
              {Array.from({ length: hud.maxLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                    idx < hud.lives
                      ? 'fill-rose-500 text-rose-500'
                      : 'fill-slate-800 text-slate-600'
                  }`}
                />
              ))}
            </div>

            {/* Cart Shield / Deflected */}
            <div className="hidden items-center gap-2 sm:flex">
              <Shield
                className={`h-4 w-4 ${hud.inCart ? 'text-sky-400' : 'text-amber-300'}`}
              />
              <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-800 md:w-16">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.inCart ? 'bg-sky-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${hud.shieldCharge}%` }}
                />
              </div>
              <span className="font-mono-num text-xs text-slate-300">
                {hud.deflectedCount} def.
              </span>
            </div>
          </div>

          {/* Right: Touch Toggle, Settings, Audio & Pause (>= 44px hitboxes) */}
          <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setTouchMode((prev) => !prev);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                touchMode
                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-300'
                  : 'border-white/15 bg-slate-950/85 text-slate-300 hover:bg-slate-800'
              }`}
              title={touchMode ? 'Cambiar a barra de PC' : 'Activar palanca táctil'}
              aria-label="Alternar controles táctiles"
            >
              <Gamepad2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={openSettings}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-950/85 text-slate-200 transition hover:bg-slate-800"
              title="Configuración (Sonido, Imagen y Dificultad)"
              aria-label="Abrir configuración"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-950/85 text-slate-200 transition hover:bg-slate-800"
              aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                engineRef.current?.setPhase(hud.phase === 'paused' ? 'playing' : 'paused');
              }}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/85 px-3 text-xs font-semibold text-slate-100 transition hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {hud.phase === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              <span className="hidden sm:inline">{hud.phase === 'paused' ? 'Reanudar' : 'Pausa'}</span>
            </button>
          </div>
        </header>
      )}

      {/* Dynamic Event Banner */}
      {hud.phase === 'playing' && hud.bannerText && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-20 w-[90vw] max-w-md -translate-x-1/2 md:top-20">
          <div className="rounded-xl border border-amber-400/40 bg-slate-950/90 px-4 py-2 text-center font-display text-xs font-semibold text-amber-200 shadow-lg md:text-sm">
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:items-center md:justify-start md:p-12">
          <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/90 p-5 shadow-2xl md:p-8">
            <div className="text-xs font-semibold tracking-wide text-amber-300">
              Aventura de Plataformas 3D · Modo {DIFFICULTY_LABEL[settings.difficulty]}
            </div>
            <h1 className="mt-1.5 font-display text-3xl font-bold leading-tight text-white sm:text-4xl md:text-5xl">
              Zarpas Estelares
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200 md:text-base">
              Acompaña a <strong className="text-amber-300">Kato</strong> y a su hermana{' '}
              <strong className="text-sky-300">Luna</strong> a través de tres universos
              tridimensionales. Salta entre plataformas con cámaras clásicas hacia el fondo,
              laterales y hacia la cámara, recolecta estrellas y desbloquea el{' '}
              <strong className="text-amber-300">Carrito Estelar</strong> para repeler bolas de
              fuego y meteoros.
            </p>

            {/* Quick Difficulty Picker on Title Screen */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Dificultad:</span>
              {(['facil', 'medio', 'dificil'] as DifficultyMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    handleSettingsChange({ ...settings, difficulty: mode });
                  }}
                  className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                    settings.difficulty === mode
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {DIFFICULTY_LABEL[mode]}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 md:mt-5 md:gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="flex min-h-[46px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 font-display text-base font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                <span>¡Comenzar Aventura!</span>
              </button>

              <button
                type="button"
                onClick={openSettings}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/20 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Settings className="h-4 w-4 text-sky-300" />
                <span>Configuración</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/20 bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 whitespace-nowrap shrink-0"
                aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            <div className="mt-4 border-t border-white/10 pt-3.5">
              <div className="mb-2 text-xs font-medium text-slate-400">
                O elige un universo directamente:
              </div>
              <div className="flex flex-wrap gap-2">
                {([0, 1, 2] as UniverseId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => engineRef.current?.selectUniverse(id, true)}
                    className="min-h-[40px] rounded-lg border border-white/15 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-amber-400/60 hover:text-amber-300 whitespace-nowrap shrink-0"
                  >
                    {id + 1}. {UNIVERSES[id].name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && !settingsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-white/15 bg-slate-950 p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Juego en Pausa</h2>
            <p className="mt-1 text-sm text-slate-300">
              {hud.universeName} · {DIFFICULTY_LABEL[hud.difficulty]} · {hud.stars} estrellas
            </p>

            {/* Quick Universe & Camera Selectors inside Pause */}
            <div className="mt-4 space-y-3 border-y border-white/10 py-3.5 text-left">
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-400">Cambiar universo</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as UniverseId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => engineRef.current?.selectUniverse(id, true)}
                      className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                        hud.universeIndex === id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      U{id + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-400">Modo de cámara</div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      [null, 'Auto'],
                      ['forward', 'Fondo'],
                      ['towardCamera', 'Cámara'],
                      ['lateral', 'Lateral'],
                    ] as [CameraMode | null, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleCameraSwitch(mode)}
                      className={`min-h-[38px] rounded-lg px-1.5 py-1 text-xs font-medium transition ${
                        camOverride === mode
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  engineRef.current?.setPhase('playing');
                }}
                className="min-h-[44px] rounded-xl bg-amber-500 px-5 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={openSettings}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-sky-200 hover:bg-slate-800"
              >
                <Settings className="h-4 w-4" />
                <span>Configuración (Sonido, Imagen, Modo)</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartUniverse()}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Reiniciar Universo
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  engineRef.current?.setPhase('title');
                }}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
              >
                Volver al Menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Complete Modal */}
      {hud.phase === 'levelComplete' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/35 bg-slate-950 p-6 text-center shadow-2xl md:p-7">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-white md:text-3xl">
              ¡Universo Completado!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Kato y Luna cruzaron el portal de <strong className="text-amber-300">{hud.universeName}</strong>.
            </p>
            <div className="mt-4 flex justify-center gap-6 text-sm text-slate-200">
              <span>
                Estrellas: <strong className="font-mono-num text-amber-300">{hud.stars}/{hud.totalUniverseStars}</strong>
              </span>
              <span>
                Meteoros repelidos: <strong className="font-mono-num text-sky-300">{hud.deflectedCount}</strong>
              </span>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.nextUniverse()}
                className="min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Siguiente Universo
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartUniverse()}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Repetir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {hud.phase === 'gameOver' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-rose-500/35 bg-slate-950 p-7 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-rose-400">¡Oh no, meteoros!</h2>
            <p className="mt-2 text-sm text-slate-300">
              Kato y Luna necesitan otro intento para cruzar {hud.universeName}.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.restartUniverse()}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reintentar</span>
              </button>
              <button
                type="button"
                onClick={openSettings}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-sky-200 hover:bg-slate-800"
              >
                Ajustar Modo
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('title')}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
              >
                Menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Victory Modal */}
      {hud.phase === 'victory' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-sky-400/40 bg-slate-950 p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
              <Star className="h-8 w-8 fill-amber-300" />
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold text-white">
              ¡Victoria Galáctica!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              Kato y Luna han recorrido todos los universos en su Carrito Estelar y defendido
              la galaxia de las lluvias de meteoros.
            </p>
            <div className="mt-4 flex justify-center gap-6 text-sm text-slate-200">
              <span>
                Estrellas totales:{' '}
                <strong className="font-mono-num text-amber-300">{hud.totalStarsCollected}</strong>
              </span>
              <span>
                Defensas:{' '}
                <strong className="font-mono-num text-sky-300">{hud.deflectedCount}</strong>
              </span>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Jugar de Nuevo
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase('title')}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={closeSettings}
        />
      )}

      {/* Mobile & Tablet Thumb-Zone Touch Controls */}
      {hud.phase === 'playing' && touchMode && (
        <TouchControls
          inCart={hud.inCart}
          onInput={handleVirtualInput}
        />
      )}

      {/* Desktop Collapsible Bottom Dock */}
      {hud.phase === 'playing' && !touchMode && (
        <div className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-slate-950/88 px-3 py-1 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{dockOpen ? 'Ocultar controles (H)' : 'Mostrar controles (H)'}</span>
          </button>

          {dockOpen && (
            <div className="flex max-w-[95vw] flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-slate-950/88 px-4 py-2.5 shadow-2xl">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span><strong className="text-white">WASD / Flechas</strong> Mover</span>
                <span aria-hidden="true">·</span>
                <span><strong className="text-emerald-300">Espacio</strong> Saltar</span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-amber-300">E / Shift</strong>{' '}
                  {hud.inCart ? 'Escudo Carrito' : 'Giro Crash'}
                </span>
              </div>

              <div className="h-6 w-px bg-white/15" />

              {/* Universe Switcher */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                {([0, 1, 2] as UniverseId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => engineRef.current?.selectUniverse(id, true)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                      hud.universeIndex === id
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    U{id + 1}
                  </button>
                ))}
              </div>

              {/* Camera Mode Selector */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                <Camera className="mx-1 h-3.5 w-3.5 text-slate-400" />
                {(
                  [
                    [null, 'Auto'],
                    ['forward', 'Fondo'],
                    ['towardCamera', 'Cámara'],
                    ['lateral', 'Lateral'],
                  ] as [CameraMode | null, string][]
                ).map(([mode, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleCameraSwitch(mode)}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      camOverride === mode
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
