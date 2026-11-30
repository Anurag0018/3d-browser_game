import { memo, type PointerEvent as RPointerEvent } from "react";
import type { HudState } from "@/game/types";
import { fmt } from "@/game/types";
import { cn } from "@/utils/cn";
import { Badge, Icon, IconBtn, Meter } from "./ui";

export interface Toast {
  id: number;
  label: string;
  sub?: string;
  tone: "mint" | "amber" | "coral" | "cyan";
}

export interface HudProps {
  hud: HudState;
  best: number;
  isTouch: boolean;
  muted: boolean;
  toasts: Toast[];
  impact: { id: number; tone: "damage" | "lightning" } | null;
  onPause: () => void;
  onToggleSound: () => void;
  onCamera: () => void;
  onSteer: (v: number) => void;
  onBoost: (v: boolean) => void;
  onBrake: (v: boolean) => void;
}

const toneText = {
  mint: "text-mint",
  amber: "text-amber",
  coral: "text-coral",
  cyan: "text-cyan",
};

function hold(onDown: () => void, onUp: () => void) {
  return {
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onDown();
    },
    onPointerUp: (e: RPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onUp();
    },
    onPointerCancel: () => onUp(),
    onPointerLeave: () => onUp(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

function Speedo({ speed, boosting }: { speed: number; boosting: boolean }) {
  const pct = Math.min(1, speed / 300);
  return (
    <div className="relative h-[104px] w-[104px] sm:h-[132px] sm:w-[132px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[135deg]">
        <defs>
          <linearGradient id="speedGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5ff5d0" />
            <stop offset="70%" stopColor="#45d6ff" />
            <stop offset="100%" stopColor="#ffb95c" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth="5"
          pathLength={100}
          strokeDasharray="68 32"
          strokeLinecap="round"
        />
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="url(#speedGrad)"
          strokeWidth="5"
          pathLength={100}
          strokeDasharray={`${68 * pct} 100`}
          strokeLinecap="round"
          className={cn("transition-[stroke-dasharray] duration-150", boosting && "drop-shadow-[0_0_6px_rgba(95,245,208,0.9)]")}
        />
        <circle cx="60" cy="60" r="41" fill="rgba(4,8,13,0.55)" stroke="rgba(255,255,255,0.06)" />
        {Array.from({ length: 9 }).map((_, i) => {
          const a = (i / 8) * 270 - 0;
          return (
            <line
              key={i}
              x1="60"
              y1="12"
              x2="60"
              y2="17"
              stroke={i < Math.round(pct * 8) ? "#5ff5d0" : "rgba(255,255,255,0.18)"}
              strokeWidth="1.5"
              transform={`rotate(${a} 60 60)`}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[26px] font-medium leading-none tracking-tighter text-ice sm:text-[34px]">
          {Math.round(speed)}
        </span>
        <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.24em] text-mute">km/h</span>
        {boosting && <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.2em] text-mint anim-flare">nitro</span>}
      </div>
    </div>
  );
}

function HudInner({
  hud,
  best,
  isTouch,
  muted,
  toasts,
  impact,
  onPause,
  onToggleSound,
  onCamera,
  onSteer,
  onBoost,
  onBrake,
}: HudProps) {
  const mm = Math.floor(hud.timeLeft / 60);
  const ss = Math.floor(hud.timeLeft % 60);
  const timeStr = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  const lowTime = hud.timeLeft < 16;
  const integrityTone = hud.integrity > 60 ? "mint" : hud.integrity > 30 ? "amber" : "coral";
  const gateProgress = Math.max(0.04, Math.min(1, 1 - hud.nextGate / 420));

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      {/* wet lens atmosphere */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
        {[
          { l: "6%", t: "12%", w: 9, h: 15, d: 0 },
          { l: "12%", t: "34%", w: 5, h: 8, d: 3.2 },
          { l: "82%", t: "9%", w: 12, h: 20, d: 1.4 },
          { l: "90%", t: "30%", w: 6, h: 10, d: 5.1 },
          { l: "72%", t: "44%", w: 4, h: 7, d: 2.2 },
          { l: "26%", t: "6%", w: 6, h: 11, d: 4.4 },
        ].map((d0, i) => (
          <span
            key={i}
            className="wet-drop"
            style={{
              left: d0.l,
              top: d0.t,
              width: d0.w,
              height: d0.h,
              animationDuration: `${7 + i * 1.7}s`,
              animationDelay: `${d0.d}s`,
            }}
          />
        ))}
      </div>

      {hud.boosting && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 52%, transparent 30%, rgba(95,245,208,0.05) 58%, rgba(95,245,208,0.14) 100%)",
          }}
        />
      )}

      {/* cinematic letterbox + vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(0,0,0,0.55)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/65 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/75 to-transparent" />

      {/* impact flashes */}
      <div
        className="absolute inset-0 opacity-0"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(255,60,80,0.05) 20%, rgba(255,35,60,0.55) 100%)",
          boxShadow: "inset 0 0 160px rgba(255,40,60,0.6)",
        }}
      />
      {impact && (
        <div
          key={impact.id}
          className={cn(
            "absolute inset-0",
            impact.tone === "damage" ? "anim-impact-damage" : "anim-impact-lightning"
          )}
          style={{
            background:
              impact.tone === "damage"
                ? "radial-gradient(ellipse at center, rgba(255,70,80,0.12) 25%, rgba(255,20,40,0.62) 100%)"
                : "linear-gradient(180deg, rgba(215,240,255,0.75), rgba(150,200,255,0.18) 60%, transparent)",
          }}
        />
      )}

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5 sm:p-4">
        <div className="flex flex-col gap-1.5 sm:gap-2">
          <div className="glass-soft clip-corner min-w-[142px] px-3 py-2 sm:min-w-[186px] sm:px-4 sm:py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <Icon name="timer" size={11} className={lowTime ? "text-coral" : "text-mint"} />
                <span className="hud-label">Shift window</span>
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">best {fmt(best)}</span>
            </div>
            <div className="mt-0.5 flex items-end justify-between">
              <span
                className={cn(
                  "font-mono text-[24px] font-bold leading-none tracking-tight tabular-nums sm:text-[30px]",
                  lowTime ? "text-coral anim-flare" : "text-ice"
                )}
              >
                {timeStr}
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-mute">
                {fmt(hud.distance)}m
              </span>
            </div>
          </div>
          <div className="glass-soft clip-corner flex items-center justify-between gap-3 px-3 py-1.5 sm:hidden">
            <span className="flex items-center gap-1.5">
              <Icon name="pin" size={10} className="text-mint" />
              <span className="hud-label">Gate</span>
            </span>
            <span className="font-mono text-[10px] tabular-nums text-mint">{hud.nextGate}m</span>
          </div>
          <div className="glass-soft clip-corner px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5">
                <Icon name="shield" size={11} className={integrityTone === "coral" ? "text-coral" : integrityTone === "amber" ? "text-amber" : "text-mint"} />
                <span className="hud-label">Frame</span>
              </span>
              <span className="font-mono text-[9px] tabular-nums text-ice/80">{Math.round(hud.integrity)}%</span>
            </div>
            <Meter value={hud.integrity} tone={integrityTone} segments={12} height="h-1" />
          </div>
        </div>

        {/* objective */}
        <div className="mt-1 hidden flex-col items-center sm:flex">
          <div className="glass-soft clip-corner min-w-[230px] px-4 py-2">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5">
                <Icon name="pin" size={11} className="text-mint" />
                <span className="hud-label">Next drop gate</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-mint">{hud.nextGate}m</span>
            </div>
            <div className="relative mt-2 h-[3px] w-full overflow-hidden bg-white/10">
              <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-mint/40 to-mint" style={{ width: `${gateProgress * 100}%` }} />
              <span
                className="absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rotate-45 bg-mint shadow-[0_0_8px_#5ff5d0]"
                style={{ left: `calc(${gateProgress * 100}% - 3px)` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">
                {hud.parcels} parcels · {hud.gates} gates
              </span>
              <span className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.15em] text-cyan/80">
                <Icon name={hud.weatherIntensity > 0.6 ? "rain" : "wind"} size={9} />
                {hud.weather.toLowerCase()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="glass-soft clip-corner px-3 py-2 sm:px-4">
            <div className="flex items-center justify-end gap-2">
              <span className="hud-label">Run score</span>
              {hud.multiplier > 1 && (
                <span className="bg-mint px-1.5 py-0.5 font-mono text-[9px] font-bold text-ink">×{hud.multiplier}</span>
              )}
            </div>
            <div className="font-mono text-[22px] font-bold leading-none tracking-tight tabular-nums text-mint sm:text-[28px]">
              {fmt(hud.score)}
            </div>
            <div className="mt-1 flex items-center justify-end gap-2 font-mono text-[8px] uppercase tracking-[0.16em] text-mute">
              <span>{hud.clock}</span>
              <span className="h-2 w-[1px] bg-white/15" />
              <span className={hud.weather === "storm" ? "text-amber" : "text-cyan"}>{hud.weather}</span>
            </div>
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5">
            <IconBtn name="camera" label="Toggle camera (C)" onClick={onCamera} size={15} className="h-9 w-9" />
            <IconBtn name={muted ? "mute" : "sound"} label="Toggle audio (M)" onClick={onToggleSound} size={15} className="h-9 w-9" />
            <IconBtn name="pause" label="Pause (Esc)" onClick={onPause} size={15} className="h-9 w-9" active />
          </div>
        </div>
      </div>

      {/* toasts */}
      <div className="absolute left-1/2 top-[104px] flex w-[min(92vw,460px)] -translate-x-1/2 flex-col items-center gap-1.5 sm:top-[120px]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-toast flex w-full items-center gap-2.5 border border-white/10 bg-black/55 px-3 py-2 backdrop-blur-md"
            style={{ boxShadow: `inset 2px 0 0 ${t.tone === "coral" ? "#ff5d73" : t.tone === "amber" ? "#ffb95c" : t.tone === "cyan" ? "#45d6ff" : "#5ff5d0"}` }}
          >
            <Icon
              name={t.tone === "coral" ? "skull" : t.tone === "amber" ? "package" : t.tone === "cyan" ? "bolt" : "gate"}
              size={13}
              className={toneText[t.tone]}
            />
            <div className="min-w-0 flex-1">
              <div className={cn("truncate font-mono text-[10px] font-medium uppercase tracking-[0.16em] sm:text-[11px]", toneText[t.tone])}>
                {t.label}
              </div>
              {t.sub && <div className="truncate font-mono text-[8px] uppercase tracking-[0.15em] text-mute">{t.sub}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* bottom bar */}
      <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-4">
        {isTouch ? (
          <div className="flex flex-col gap-2">
            <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
              <div className="glass-soft clip-corner flex items-center gap-3 px-3 py-1.5">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-[22px] font-medium leading-none tracking-tighter text-ice tabular-nums">{Math.round(hud.speed)}</span>
                  <span className="font-mono text-[7px] uppercase tracking-[0.16em] text-mute">km/h</span>
                </div>
                <span className="h-6 w-px bg-white/12" />
                <div className="w-20">
                  <div className="mb-1 flex items-center justify-between">
                    <Icon name="bolt" size={8} className={hud.boosting ? "text-amber" : "text-mint"} />
                    <span className={cn("font-mono text-[8px] tabular-nums", hud.boosting ? "text-amber" : "text-mute")}>{Math.round(hud.boost)}</span>
                  </div>
                  <Meter value={hud.boost} tone={hud.boosting ? "amber" : "mint"} segments={10} height="h-1" />
                </div>
              </div>
              <div className="glass-soft clip-corner flex items-center gap-2.5 px-2.5 py-1.5">
                <span className="flex items-center gap-1 font-mono text-[9px] tabular-nums text-amber"><Icon name="package" size={9} />{hud.parcels}</span>
                <span className="flex items-center gap-1 font-mono text-[9px] tabular-nums text-mint"><Icon name="gate" size={9} />{hud.gates}</span>
                {hud.multiplier > 1 && <span className="bg-mint px-1 py-0.5 font-mono text-[8px] font-bold text-ink">×{hud.multiplier}</span>}
              </div>
            </div>
            <div className="flex items-end justify-between">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  {...hold(() => onSteer(-1), () => onSteer(0))}
                  aria-label="Steer left"
                  className="flex h-[62px] w-[64px] items-center justify-center rounded-xl border border-white/20 bg-black/50 text-ice/85 backdrop-blur-md active:border-mint/70 active:bg-mint/20 active:text-mint"
                >
                  <Icon name="chevron-left" size={26} />
                </button>
                <button
                  {...hold(() => onSteer(1), () => onSteer(0))}
                  aria-label="Steer right"
                  className="flex h-[62px] w-[64px] items-center justify-center rounded-xl border border-white/20 bg-black/50 text-ice/85 backdrop-blur-md active:border-mint/70 active:bg-mint/20 active:text-mint"
                >
                  <Icon name="chevron-right" size={26} />
                </button>
              </div>
              <div className="pointer-events-auto flex items-end gap-2">
                <button
                  {...hold(() => onBrake(true), () => onBrake(false))}
                  className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-white/20 bg-black/50 font-mono text-[8px] uppercase tracking-widest text-mute backdrop-blur-md active:border-coral/70 active:text-coral"
                  aria-label="Brake"
                >
                  Brake
                </button>
                <button
                  {...hold(() => onBoost(true), () => onBoost(false))}
                  className="relative flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border border-mint/50 bg-mint/15 text-mint shadow-[0_0_26px_-6px_rgba(95,245,208,0.8)] backdrop-blur-md active:scale-95 active:bg-mint/30"
                  aria-label="Nitro boost"
                >
                  <Icon name="bolt" size={22} />
                  <span className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.14em]">Boost</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-end justify-between gap-2">
            <div className="flex items-end gap-2 sm:gap-3">
              <div className="glass-soft clip-corner p-1.5 sm:p-2">
                <Speedo speed={hud.speed} boosting={hud.boosting} />
              </div>
              <div className="mb-1 w-[104px] sm:w-[168px]">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Icon name="bolt" size={10} className={hud.boosting ? "text-amber" : "text-mint"} />
                    <span className="hud-label">Nitro</span>
                  </span>
                  <span className={cn("font-mono text-[9px] tabular-nums", hud.boosting ? "text-amber" : "text-ice/80")}>{Math.round(hud.boost)}%</span>
                </div>
                <Meter value={hud.boost} tone={hud.boosting ? "amber" : "mint"} segments={16} height="h-2" />
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone={hud.combo > 3 ? "mint" : "mute"}>
                    <Icon name="route" size={9} /> chain {hud.combo}
                  </Badge>
                  <span className="hidden font-mono text-[8px] uppercase tracking-[0.16em] text-mute/70 md:inline">
                    hold <span className="text-ice/80">shift</span> to boost
                  </span>
                </div>
              </div>
            </div>

            <div className="hidden items-end gap-2 sm:flex">
              <div className="glass-soft clip-corner grid grid-cols-3 divide-x divide-white/8 px-1 py-2">
                {[
                  { label: "Parcels", value: hud.parcels, icon: "package" as const, tone: "text-amber" },
                  { label: "Gates", value: hud.gates, icon: "gate" as const, tone: "text-mint" },
                  { label: "Near miss", value: hud.nearMisses, icon: "bolt" as const, tone: "text-cyan" },
                ].map((s) => (
                  <div key={s.label} className="px-3">
                    <div className="flex items-center gap-1.5">
                      <Icon name={s.icon} size={10} className={s.tone} />
                      <span className="hud-label">{s.label}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[17px] font-medium leading-none tabular-nums text-ice">{s.value}</div>
                  </div>
                ))}
              </div>
              <div className="glass-soft clip-corner flex flex-col items-center px-3 py-2">
                <span className="hud-label">Top</span>
                <span className="font-mono text-[13px] tabular-nums text-ice">{hud.topSpeed}</span>
                <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-mute">km/h</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isTouch && (
        <div className="absolute bottom-1 left-1/2 hidden -translate-x-1/2 items-center gap-3 font-mono text-[8px] uppercase tracking-[0.18em] text-white/25 lg:flex">
          <span>A / D steer</span>
          <span>W throttle</span>
          <span>S brake</span>
          <span>SHIFT nitro</span>
          <span>E horn</span>
          <span>C camera</span>
        </div>
      )}
    </div>
  );
}

export const Hud = memo(HudInner);
