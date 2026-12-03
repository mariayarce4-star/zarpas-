import { memo, useRef, useState } from 'react';
import { Shield, Zap } from 'lucide-react';
import { VirtualInputState } from '../game/GameEngine';

interface TouchControlsProps {
  inCart: boolean;
  onInput: (partial: Partial<VirtualInputState>) => void;
}

export const TouchControls = memo(function TouchControls({ inCart, onInput }: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [activeStick, setActiveStick] = useState(false);

  const maxRadius = 40;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onInput({
      analogX: dx / maxRadius,
      analogY: dy / maxRadius,
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setActiveStick(false);
    setKnobOffset({ x: 0, y: 0 });
    onInput({ analogX: 0, analogY: 0 });
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStick(true);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    resetStick();
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-7 md:pb-6"
      aria-label="Controles táctiles"
    >
      {/* Left Thumb Zone: Analog Joystick */}
      <div
        ref={padRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-slate-950/65 shadow-xl md:h-32 md:w-32"
        role="slider"
        aria-label="Palanca de movimiento"
        aria-valuetext={`${Math.round(knobOffset.x)}, ${Math.round(knobOffset.y)}`}
      >
        <div className="h-20 w-20 rounded-full border border-white/10" />
        <div
          className={`absolute h-12 w-12 rounded-full border-2 shadow-lg transition-colors ${
            activeStick
              ? 'border-amber-200 bg-amber-400'
              : 'border-white/40 bg-slate-800/90'
          }`}
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Thumb Zone: Action + Jump */}
      <div className="pointer-events-auto flex items-end gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            onInput({ actionPressed: true });
          }}
          onPointerUp={() => onInput({ actionPressed: false })}
          onPointerCancel={() => onInput({ actionPressed: false })}
          className={`flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform active:scale-95 md:h-16 md:w-16 ${
            inCart
              ? 'border-sky-200 bg-sky-500 text-slate-950'
              : 'border-amber-200 bg-amber-400 text-slate-950'
          }`}
          aria-label={inCart ? 'Activar Escudo del Carrito' : 'Giro Crash'}
        >
          {inCart ? <Shield className="h-5 w-5" /> : <Zap className="h-5 w-5" />}
          <span className="font-display text-[10px] font-bold leading-none mt-0.5">
            {inCart ? 'Escudo' : 'Giro'}
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            onInput({ jumpPressed: true });
          }}
          onPointerUp={() => onInput({ jumpPressed: false })}
          onPointerCancel={() => onInput({ jumpPressed: false })}
          className="flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-500 font-display text-xs font-bold text-slate-950 shadow-xl transition-transform active:scale-95 md:h-[72px] md:w-[72px] md:text-sm"
          aria-label="Saltar"
        >
          Saltar
        </button>
      </div>
    </div>
  );
});
