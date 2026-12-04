import { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerRef = useRef<number | null>(null);
  const maxRadius = 28;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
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
    setKnob({ x: dx, y: dy });
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  const reset = () => {
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          activePointerRef.current = e.pointerId;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          reset();
        }}
        onPointerCancel={reset}
        className="relative flex h-20 w-20 touch-none items-center justify-center rounded-full border-2 border-[#2D231E] bg-[#FFFBF4]/85 shadow-[0_3px_0_#2D231E]"
      >
        <div className="pointer-events-none absolute h-11 w-11 rounded-full border border-dashed border-[#2D231E]/25" />
        <div
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
          className="pointer-events-none h-8 w-8 rounded-full border-2 border-[#2D231E] bg-[#E85D4A] shadow-[0_2px_0_#2D231E]"
        />
      </div>
    </div>
  );
}
