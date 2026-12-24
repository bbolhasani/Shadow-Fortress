import { useRef, useState } from 'react';
import { Swords, Wind, Zap } from 'lucide-react';
import { mapJoystickDelta } from '../game/mobile';
import { ITEM_SPRITES } from '../game/tilemap';
import { SpriteIcon } from './SpriteIcon';

interface MobileControlsProps {
  rotated: boolean;
  dashReadyRatio: number;
  skillReadyRatio: number;
  potions: number;
  hp: number;
  maxHp: number;
  onMove: (x: number, y: number) => void;
  onAttackStart: () => void;
  onAttackEnd: () => void;
  onDash: () => void;
  onUseSkill: () => void;
  onUsePotion: () => void;
}

const JOY_RADIUS = 44;

export function MobileControls({
  rotated,
  dashReadyRatio,
  skillReadyRatio,
  potions,
  hp,
  maxHp,
  onMove,
  onAttackStart,
  onAttackEnd,
  onDash,
  onUseSkill,
  onUsePotion,
}: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const attackPointerRef = useRef<number | null>(null);

  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [attackActive, setAttackActive] = useState(false);

  const dashReady = dashReadyRatio >= 0.99;
  const skillReady = skillReadyRatio >= 0.99;
  const canHeal = potions > 0 && hp < maxHp;

  const updateJoystick = (clientX: number, clientY: number) => {
    const res = mapJoystickDelta(
      clientX - centerRef.current.x,
      clientY - centerRef.current.y,
      rotated,
      JOY_RADIUS
    );
    setKnob({ x: res.knobX, y: res.knobY });
    onMove(res.x, res.y);
  };

  const resetJoystick = () => {
    pointerIdRef.current = null;
    setJoyActive(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between"
      style={{
        paddingLeft: 'max(16px, env(safe-area-inset-left))',
        paddingRight: 'max(16px, env(safe-area-inset-right))',
        paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
      }}
    >
      {/* Left Thumb: Smooth 360° Analog Virtual Joystick */}
      <div
        ref={baseRef}
        role="application"
        aria-label="دسته حرکت"
        onPointerDown={(e) => {
          if (pointerIdRef.current !== null) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          centerRef.current = {
            x: rect.left + rect.width * 0.5,
            y: rect.top + rect.height * 0.5,
          };
          pointerIdRef.current = e.pointerId;
          setJoyActive(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== pointerIdRef.current) return;
          e.preventDefault();
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerId !== pointerIdRef.current) return;
          resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (e.pointerId !== pointerIdRef.current) return;
          resetJoystick();
        }}
        className={`pointer-events-auto relative flex h-[112px] w-[112px] touch-none items-center justify-center rounded-full border-3 border-[#3f2631] bg-[#262b44]/68 transition-opacity sm:h-[120px] sm:w-[120px] ${
          joyActive ? 'opacity-100' : 'opacity-78'
        }`}
        style={{
          boxShadow:
            'inset 0 2px 10px rgba(15, 12, 24, 0.72), 0 4px 0 rgba(25, 16, 22, 0.5)',
        }}
      >
        {/* Subtle inner compass ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-[78px] w-[78px] rounded-full border-2 border-dashed border-[#8b9bb4]/35 sm:h-[84px] sm:w-[84px]"
        />
        {/* Movable analog knob */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute flex h-[48px] w-[48px] items-center justify-center rounded-full border-3 border-[#3f2631] ${
            joyActive ? 'bg-[#feae34]' : 'bg-[#52607c]'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            boxShadow: joyActive
              ? 'inset 0 3px 0 #fee761, inset 0 -3px 0 #c97b18, 0 3px 0 #24151c'
              : 'inset 0 2px 0 #8b9bb4, inset 0 -3px 0 #343d52, 0 3px 0 #24151c',
          }}
        >
          <span
            className={`h-3 w-3 rounded-full ${
              joyActive ? 'bg-[#3f2631]' : 'bg-[#c0cbdc]/65'
            }`}
          />
        </div>
      </div>

      {/* Right Thumb: Arc-shaped Action Cluster (Potion & Skill stacked cleanly next to Dash & Attack) */}
      <div className="pointer-events-auto relative flex items-end gap-2.5">
        <div className="flex flex-col items-center gap-2 pb-0.5">
          {/* Potion Quick-Use Button */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="استفاده از معجون"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUsePotion();
            }}
            className={`dungeon-hud-plate relative flex h-11 w-11 touch-none items-center justify-center rounded-full active:scale-95 ${
              canHeal
                ? 'border-[#ff706d] opacity-100'
                : potions > 0
                ? 'opacity-85'
                : 'opacity-45'
            }`}
          >
            <SpriteIcon coord={ITEM_SPRITES.potionRed} size={20} />
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#3f2631] bg-[#262b44] px-1 text-[10px] font-bold tabular-nums text-[#fee761]">
              {potions.toLocaleString('fa-IR')}
            </span>
          </button>

          {/* Special Skill Button */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="مهارت ویژه"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUseSkill();
            }}
            className={`dungeon-btn-secondary relative flex h-12 w-12 touch-none flex-col items-center justify-center overflow-hidden rounded-full active:scale-95 ${
              skillReady ? 'border-[#b97aff] opacity-98' : 'opacity-65'
            }`}
          >
            {!skillReady && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#b97aff]/40"
                style={{ height: `${Math.round(skillReadyRatio * 100)}%` }}
              />
            )}
            <Zap className={`relative h-4 w-4 ${skillReady ? 'text-[#fee761]' : 'text-[#b97aff]'}`} />
            <span className="relative text-[9px] font-extrabold leading-tight text-[#f8f3e9]">
              مهارت
            </span>
          </button>
        </div>

        {/* Dash Button with visual readiness bar */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="جاخالی"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDash();
          }}
          className={`dungeon-btn-secondary relative mb-0.5 flex h-14 w-14 touch-none flex-col items-center justify-center overflow-hidden rounded-full active:scale-95 ${
            dashReady ? 'border-[#6ab0ff] opacity-95' : 'opacity-68'
          }`}
        >
          {!dashReady && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#6ab0ff]/35"
              style={{ height: `${Math.round(dashReadyRatio * 100)}%` }}
            />
          )}
          <Wind className="relative h-5 w-5 text-[#d5e9ff]" />
          <span className="relative text-[10px] font-extrabold leading-tight text-[#f8f3e9]">
            جاخالی
          </span>
        </button>

        {/* Primary Attack Button (supports press-and-hold auto-attack!) */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="حمله"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            attackPointerRef.current = e.pointerId;
            setAttackActive(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            onAttackStart();
          }}
          onPointerUp={(e) => {
            if (e.pointerId !== attackPointerRef.current) return;
            attackPointerRef.current = null;
            setAttackActive(false);
            onAttackEnd();
          }}
          onPointerCancel={(e) => {
            if (e.pointerId !== attackPointerRef.current) return;
            attackPointerRef.current = null;
            setAttackActive(false);
            onAttackEnd();
          }}
          className={`dungeon-btn-primary flex h-[76px] w-[76px] touch-none flex-col items-center justify-center gap-0.5 rounded-full sm:h-[82px] sm:w-[82px] ${
            attackActive ? 'scale-95 brightness-110' : 'opacity-96'
          }`}
        >
          <Swords className="h-7 w-7 text-[#3f2631]" />
          <span className="font-display text-sm leading-none text-[#3f2631]">
            حمله
          </span>
        </button>
      </div>
    </div>
  );
}
