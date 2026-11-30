import { useState } from "react";
import type { ReactNode } from "react";
import type { GameSettings, HighScore, HudState, RunResult } from "@/game/types";
import { fmt } from "@/game/types";
import { cn } from "@/utils/cn";
import { Badge, Brand, Btn, CornerMarks, Eyebrow, Icon, IconBtn, Kbd, Segmented, Slider } from "./ui";

/* ------------------------------- loading ------------------------------- */

export function LoadingScreen({ progress, note }: { progress: number; note: string }) {
  const log = [
    { label: "Render core", at: 8 },
    { label: "Atmosphere / sky IBL", at: 20 },
    { label: "Volumetric street lights", at: 34 },
    { label: "District 07 geometry", at: 48 },
    { label: "Traffic simulation", at: 62 },
    { label: "Rider & machine", at: 74 },
    { label: "Route + gate logic", at: 86 },
    { label: "Shader warm-up", at: 94 },
  ];
  return (
    <div className="scanlines grain fixed inset-0 z-50 flex flex-col overflow-hidden bg-ink">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_20%,rgba(35,80,110,0.4),transparent_60%),radial-gradient(ellipse_at_20%_90%,rgba(95,245,208,0.1),transparent_55%)]" />
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(95,245,208,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(95,245,208,0.4) 1px, transparent 1px)",
          backgroundSize: "84px 84px",
          maskImage: "radial-gradient(ellipse at 50% 40%, black 10%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 40%, black 10%, transparent 70%)",
        }}
      />
      <div className="relative z-10 flex flex-1 flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-start justify-between">
          <Brand />
          <div className="text-right">
            <div className="font-mono text-[9px] uppercase tracking-[0.28em] text-mute">Courier OS</div>
            <div className="mt-1 font-mono text-[10px] tracking-[0.2em] text-mint">v2.7.1 / DISTRICT 07</div>
          </div>
        </div>

        <div className="max-w-3xl">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint shadow-[0_0_10px_#5ff5d0]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-mint">Establishing night link</span>
          </div>
          <h1 className="font-display text-[clamp(3.4rem,10vw,8rem)] font-bold uppercase leading-[0.82] tracking-[-0.02em] text-ice">
            Night
            <br />
            <span className="text-mint/90">Shift</span>
          </h1>
          <p className="mt-5 max-w-lg text-[13px] leading-relaxed text-mute">
            Photoreal city blocks, wet asphalt and 200 horsepower between your knees. The district does not wait.
          </p>

          <div className="mt-9 max-w-xl">
            <div className="mb-2 flex items-end justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-ice/80">{note}</span>
              <span className="font-mono text-[22px] font-medium tabular-nums text-mint">{Math.round(progress)}%</span>
            </div>
            <div className="relative h-[6px] w-full overflow-hidden border border-white/10 bg-white/[0.04]">
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-mint via-cyan to-[#9dffe9] transition-[width] duration-300 ease-out"
                style={{ width: `${progress}%` }}
              />
              <div className="absolute inset-y-0 w-16 animate-[load-bar_1.8s_ease-in-out_infinite] bg-white/25 blur-md" style={{ left: `${Math.min(96, progress)}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-4">
              {log.map((l) => (
                <div key={l.label} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex h-3 w-3 items-center justify-center border",
                      progress >= l.at ? "border-mint/50 bg-mint/20 text-mint" : "border-white/10 text-transparent"
                    )}
                  >
                    <Icon name="check" size={7} strokeWidth={3} />
                  </span>
                  <span className={cn("font-mono text-[8px] uppercase tracking-[0.1em]", progress >= l.at ? "text-ice/70" : "text-mute/45")}>
                    {l.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-6">
          <p className="max-w-sm font-mono text-[8px] uppercase leading-relaxed tracking-[0.2em] text-mute/60">
            Best experienced with sound. Keyboard, mouse and touch supported.
          </p>
          <div className="hidden items-center gap-2 sm:flex">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-px w-8 bg-white/15" />
            ))}
            <span className="font-mono text-[8px] uppercase tracking-[0.24em] text-mute">Calibrating</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ score table ---------------------------- */

function ScoreTable({ scores, limit = 6, highlightId }: { scores: HighScore[]; limit?: number; highlightId?: string }) {
  if (!scores.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-white/10 px-6 py-8 text-center">
        <Icon name="trophy" size={20} className="text-mute/40" />
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-mute">No shifts logged</p>
        <p className="text-[11px] text-mute/60">Your first run writes the record.</p>
      </div>
    );
  }
  return (
    <div className="w-full">
      <div className="grid grid-cols-[26px_1fr_auto] gap-2 border-b border-white/10 pb-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-mute">
        <span>#</span>
        <span>Rider / distance</span>
        <span className="text-right">Score</span>
      </div>
      {scores.slice(0, limit).map((s, i) => (
        <div
          key={s.id}
          className={cn(
            "grid grid-cols-[26px_1fr_auto] items-center gap-2 border-b border-white/[0.06] py-2",
            highlightId === s.id && "bg-mint/[0.07]"
          )}
        >
          <span className={cn("font-mono text-[11px]", i === 0 ? "text-amber" : i < 3 ? "text-mint" : "text-mute")}>
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-[13px] font-semibold uppercase tracking-[0.08em] text-ice">{s.callsign}</span>
              {highlightId === s.id && <span className="bg-mint px-1 font-mono text-[7px] font-bold text-ink">NEW</span>}
            </div>
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-mute">
              {fmt(s.distance)} m · {s.parcels} parcels · {s.gates} gates
            </div>
          </div>
          <span className="font-mono text-[12px] tabular-nums text-ice">{fmt(s.score)}</span>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------- menu -------------------------------- */

const WEATHER_LABEL: Record<string, string> = {
  auto: "DYNAMIC",
  clear: "CLEAR",
  rain: "HEAVY RAIN",
  storm: "THUNDERSTORM",
  fog: "DENSE FOG",
};

export function MenuScreen({
  scores,
  settings,
  callsign,
  muted,
  onStart,
  onBriefing,
  onSettings,
  onScores,
  onToggleSound,
}: {
  scores: HighScore[];
  settings: GameSettings;
  callsign: string;
  muted: boolean;
  onStart: () => void;
  onBriefing: () => void;
  onSettings: () => void;
  onScores: () => void;
  onToggleSound: () => void;
}) {
  const best = scores[0];
  return (
    <div className="no-scrollbar absolute inset-0 z-30 flex flex-col overflow-y-auto">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent lg:from-ink/95 lg:via-ink/40" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-black/45" />

      <header className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 lg:px-12 lg:pt-6">
        <div className="flex items-center gap-4">
          <Brand />
          <span className="hidden h-7 w-px bg-white/12 sm:block" />
          <div className="hidden sm:block">
            <div className="font-mono text-[8px] uppercase tracking-[0.26em] text-mute">Relay status</div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint shadow-[0_0_8px_#5ff5d0]" />
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-mint">Online · 4 riders</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <IconBtn name={muted ? "mute" : "sound"} label="Toggle sound" onClick={onToggleSound} />
          <IconBtn name="settings" label="Settings" onClick={onSettings} />
          <IconBtn name="help" label="Field manual" onClick={onBriefing} className="sm:hidden" />
          <Btn variant="ghost" size="sm" onClick={onBriefing} icon="help" className="hidden sm:inline-flex">
            Briefing
          </Btn>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-end px-5 pb-5 sm:px-8 sm:pb-7 lg:items-center lg:px-12 lg:pb-10">
        <div className="grid w-full grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="max-w-2xl">
            <div className="anim-rise">
              <Eyebrow className="mb-4">Courier protocol · sector 07</Eyebrow>
            </div>
            <h1 className="anim-slide relative font-display font-bold uppercase leading-[0.79] tracking-[-0.03em]">
              <span className="block text-[clamp(4rem,10vw,9rem)] text-ice drop-shadow-[0_8px_30px_rgba(0,0,0,0.6)]">Night</span>
              <span className="relative block bg-gradient-to-r from-mint via-[#7ff5e2] to-cyan bg-clip-text text-[clamp(4rem,10vw,9rem)] text-transparent">
                Shift
                <span className="absolute -right-2 top-3 hidden h-2.5 w-2.5 rotate-45 bg-mint sm:block" />
              </span>
            </h1>

            <div className="anim-rise delay-2 mt-4 flex items-center gap-3">
              <span className="h-px w-14 bg-gradient-to-r from-mint to-transparent sm:w-20" />
              <p className="max-w-md text-[12px] leading-relaxed text-ice/65 sm:text-[13px]">
                Thread the traffic. Bank the parcels. Hit the drop gates before the shift window burns out.
              </p>
            </div>

            <div className="anim-rise delay-3 mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Btn size="lg" variant="primary" onClick={onStart} trailing="arrow" className="min-w-[210px] justify-between">
                Start shift
              </Btn>
              <Btn size="lg" variant="ghost" onClick={onBriefing} icon="help" className="hidden sm:inline-flex">
                Field manual
              </Btn>
              <Btn size="lg" variant="soft" onClick={onScores} icon="trophy" className="px-4 sm:px-5" title="Leaderboard">
                <span className="hidden sm:inline">Records</span>
              </Btn>
            </div>

            <div className="anim-rise delay-4 mt-7 grid max-w-lg grid-cols-3 gap-2">
              {[
                { icon: "package" as const, k: "+PARCELS", v: "Route score", tone: "text-amber" },
                { icon: "gate" as const, k: "+8 SEC", v: "Drop gates", tone: "text-mint" },
                { icon: "shield" as const, k: "−34%", v: "Traffic hit", tone: "text-coral" },
              ].map((s) => (
                <div key={s.k} className="border border-white/10 bg-black/25 px-2.5 py-2 backdrop-blur-md sm:px-3">
                  <div className="flex items-center justify-between">
                    <Icon name={s.icon} size={11} className={s.tone} />
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ice/85">{s.k}</span>
                  </div>
                  <div className="mt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-mute">{s.v}</div>
                </div>
              ))}
            </div>

            <div className="anim-rise delay-5 mt-5 flex flex-wrap items-center gap-2">
              <Badge tone="mint">
                <span className="h-1 w-1 rounded-full bg-mint" /> District live
              </Badge>
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">
                {WEATHER_LABEL[settings.weather] ?? "DYNAMIC"} · {settings.timeOfDay} ops · rider {callsign}
              </span>
            </div>
          </div>

          {/* side panels */}
          <div className="hidden flex-col gap-2.5 lg:flex">
            <div className="glass clip-corner relative overflow-hidden p-4">
              <CornerMarks />
              <div className="flex items-center justify-between">
                <Eyebrow>District conditions</Eyebrow>
                <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-mute">23:48</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                {[
                  { k: "Weather", v: WEATHER_LABEL[settings.weather] ?? "DYNAMIC" },
                  { k: "Surface", v: "WET / LOW GRIP" },
                  { k: "Route", v: "OPEN CORRIDOR" },
                  { k: "Lighting", v: settings.timeOfDay.toUpperCase() },
                ].map((r) => (
                  <div key={r.k}>
                    <div className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">{r.k}</div>
                    <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ice/85">{r.v}</div>
                  </div>
                ))}
              </div>
              <svg viewBox="0 0 320 52" className="mt-4 h-12 w-full">
                <defs>
                  <linearGradient id="routeGrad" x1="0" x2="1">
                    <stop offset="0" stopColor="#5ff5d0" stopOpacity="0.2" />
                    <stop offset="0.6" stopColor="#5ff5d0" />
                    <stop offset="1" stopColor="#45d6ff" />
                  </linearGradient>
                </defs>
                <path d="M4 44 L54 44 L76 20 L162 20 L186 36 L246 36 L268 12 L316 12" fill="none" stroke="url(#routeGrad)" strokeWidth="1.6" />
                <path d="M4 44 L54 44 L76 20 L162 20 L186 36 L246 36 L268 12 L316 12" fill="none" stroke="#5ff5d0" strokeWidth="5" opacity="0.08" />
                {[
                  [4, 44],
                  [76, 20],
                  [186, 36],
                  [268, 12],
                  [316, 12],
                ].map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r={i === 0 ? 3 : 2} fill={i === 0 ? "#5ff5d0" : "#0a111c"} stroke="#5ff5d0" strokeWidth="1.4" />
                ))}
              </svg>
            </div>

            <div className="glass clip-corner relative p-4">
              <div className="flex items-center justify-between">
                <Eyebrow>Personal best</Eyebrow>
                <Icon name="trophy" size={13} className="text-amber" />
              </div>
              <div className="mt-2 flex items-end justify-between">
                <div className="font-mono text-[34px] font-bold leading-none tracking-tight text-ice">{fmt(best?.score ?? 0)}</div>
                <div className="text-right">
                  <div className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">Rider</div>
                  <div className="font-display text-[13px] uppercase tracking-[0.1em] text-mint">{best?.callsign ?? "UNRANKED"}</div>
                </div>
              </div>
              <div className="mt-3">
                <ScoreTable scores={scores} limit={3} />
              </div>
              <button
                onClick={onScores}
                className="mt-3 flex w-full items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-mute transition-colors hover:border-mint/40 hover:text-mint"
              >
                Full leaderboard
                <Icon name="arrow" size={12} />
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-black/45 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 px-5 py-2.5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="hidden shrink-0 font-mono text-[8px] uppercase tracking-[0.24em] text-mint sm:inline">Live feed</span>
            <div className="hide-mobile flex items-center gap-4 font-mono text-[8px] uppercase tracking-[0.18em] text-mute/70">
              <span>Rain expected all night</span>
              <span className="h-1 w-1 rounded-full bg-mute/40" />
              <span>Canal St. underpass flooded</span>
              <span className="h-1 w-1 rounded-full bg-mute/40" />
              <span>Gate 14 rerouted</span>
            </div>
          </div>
          <div className="flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.16em] text-mute/70">
            <span className="hidden md:inline">WASD / arrows</span>
            <Kbd wide>Shift</Kbd>
            <span className="hidden md:inline">boost</span>
            <span className="hidden h-3 w-px bg-white/15 md:inline" />
            <span>v2.7.1</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------- briefing ------------------------------ */

export function BriefingScreen({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  const steps = [
    { n: "01", t: "Bank the parcels", d: "Ride through glowing courier parcels. Each one adds score, time, and charge to your nitro.", icon: "package" as const, tone: "text-amber" },
    { n: "02", t: "Thread the traffic", d: "Cars, trucks and construction barriers cost 34% frame integrity. Close passes earn near-miss boost.", icon: "bolt" as const, tone: "text-cyan" },
    { n: "03", t: "Hit the drop gates", d: "Pass through a drop gate for +8 seconds, repaired armor, and a chain multiplier up to ×5.", icon: "gate" as const, tone: "text-mint" },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/80 p-3 backdrop-blur-md sm:items-center sm:p-6" data-modal="true">
      <div className="glass clip-corner relative my-auto w-full max-w-4xl">
        <CornerMarks />
        <div className="flex items-start justify-between border-b border-white/10 p-5 sm:p-7">
          <div>
            <Eyebrow>Courier manual · v2.7</Eyebrow>
            <h2 className="mt-2 font-display text-4xl font-bold uppercase leading-none tracking-tight text-ice sm:text-5xl">
              Field <span className="text-mint">briefing</span>
            </h2>
          </div>
          <IconBtn name="close" label="Close briefing" onClick={onClose} />
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
          <div className="space-y-2.5 sm:col-span-2">
            {steps.map((s) => (
              <div key={s.n} className="flex gap-4 border border-white/10 bg-black/25 p-3.5">
                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center border border-white/10 bg-white/[0.03]", s.tone)}>
                  <Icon name={s.icon} size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[9px] tracking-[0.2em] text-mute">{s.n}</span>
                    <h3 className="font-display text-[17px] font-semibold uppercase tracking-[0.05em] text-ice">{s.t}</h3>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-mute">{s.d}</p>
                </div>
              </div>
            ))}
          </div>

          <div>
            <Eyebrow className="mb-3">Controls — keyboard</Eyebrow>
            <div className="space-y-2">
              {[
                ["Steer", "A / D or ← →", "a"],
                ["Throttle", "W / ↑", "a"],
                ["Brake", "S / ↓", "a"],
                ["Nitro boost", "SHIFT / SPACE", "b"],
                ["Horn · traffic yields", "E", "b"],
                ["Camera chase / hood", "C", "a"],
                ["Pause shift", "ESC / P", "b"],
              ].map(([label, keys, w]) => (
                <div key={label} className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-mute">{label}</span>
                  <Kbd wide={w === "b"}>{keys}</Kbd>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Eyebrow className="mb-3">Touch · scoring · survival</Eyebrow>
            <div className="space-y-2 text-[11.5px] leading-relaxed text-mute">
              <p>
                <span className="text-ice">Touch:</span> left/right pads steer, hold <span className="text-mint">BOOST</span> for nitro, brake to set up a gap.
              </p>
              <p>
                <span className="text-ice">Chain:</span> every parcel or gate extends your chain. Multiplier climbs every 4 links, up to ×5.
              </p>
              <p>
                <span className="text-ice">Shift window:</span> starts at 75s. Parcels add 2.4s, gates add 8s. At zero, the shift ends.
              </p>
              <p>
                <span className="text-ice">Wreck:</span> three impacts end the run. Drop gates repair 16% integrity.
              </p>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Badge tone="cyan">
                <Icon name="rain" size={9} /> Dynamic weather
              </Badge>
              <Badge tone="mint">
                <Icon name="wheel" size={9} /> Wet physics
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-5 sm:p-6">
          <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-mute">Response time is everything. Ride clean.</p>
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={onClose}>
              Close
            </Btn>
            <Btn variant="primary" onClick={onStart} trailing="arrow">
              Start shift
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- settings ------------------------------ */

const QUALITY_OPTIONS = [
  { value: "low" as const, label: "Low" },
  { value: "medium" as const, label: "Med" },
  { value: "high" as const, label: "High" },
];
const TIME_OPTIONS = [
  { value: "night" as const, label: "Night" },
  { value: "dusk" as const, label: "Dusk" },
  { value: "dawn" as const, label: "Dawn" },
  { value: "storm" as const, label: "Storm" },
];
const WEATHER_OPTIONS = [
  { value: "auto" as const, label: "Auto" },
  { value: "clear" as const, label: "Clear" },
  { value: "rain" as const, label: "Rain" },
  { value: "storm" as const, label: "Storm" },
  { value: "fog" as const, label: "Fog" },
];

function SettingSection({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border border-white/10 bg-black/20 p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-ice/85">{title}</h3>
        {note && <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-mute/60">{note}</span>}
      </div>
      <div className="space-y-3.5">{children}</div>
    </section>
  );
}

export function SettingsScreen({
  settings,
  onChange,
  onClose,
  callsign,
  onCallsign,
  onDefaults,
  onRestart,
  inGame,
}: {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
  callsign: string;
  onCallsign: (v: string) => void;
  onDefaults: () => void;
  onRestart: () => void;
  inGame?: boolean;
}) {
  const [tab, setTab] = useState<"video" | "audio" | "controls">("video");
  const tabs = [
    { id: "video" as const, label: "Display", icon: "camera" as const },
    { id: "audio" as const, label: "Audio", icon: "sound" as const },
    { id: "controls" as const, label: "Controls", icon: "settings" as const },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/85 p-3 backdrop-blur-lg sm:items-center sm:p-6" data-modal="true">
      <div className="glass clip-corner relative my-auto w-full max-w-3xl">
        <CornerMarks />
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Icon name="settings" size={16} className="text-mint" />
            <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.08em] text-ice">System settings</h2>
          </div>
          <IconBtn name="close" label="Close settings" onClick={onClose} />
        </div>

        <div className="flex gap-1 border-b border-white/10 px-4 py-2 sm:px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] transition-colors",
                tab === t.id ? "bg-mint/10 text-mint" : "text-mute hover:bg-white/5 hover:text-ice"
              )}
            >
              <Icon name={t.icon} size={12} />
              {t.label}
            </button>
          ))}
        </div>

        <div className="max-h-[62vh] space-y-3 overflow-y-auto p-4 sm:max-h-[58vh] sm:p-6">
          {tab === "video" && (
            <>
              <SettingSection title="Graphics quality" note="Rebuilds render targets">
                <Segmented options={QUALITY_OPTIONS} value={settings.quality} onChange={(v) => onChange({ quality: v })} columns={3} />
                <p className="text-[10.5px] leading-relaxed text-mute/70">
                  Low disables bloom and dynamic shadows for older hardware. High adds high-res shadows and cinematic bloom.
                </p>
              </SettingSection>
              <div className="grid gap-3 sm:grid-cols-2">
                <SettingSection title="Lighting preset">
                  <Segmented options={TIME_OPTIONS} value={settings.timeOfDay} onChange={(v) => onChange({ timeOfDay: v })} columns={2} />
                </SettingSection>
                <SettingSection title="Weather" note="Auto cycles">
                  <Segmented options={WEATHER_OPTIONS} value={settings.weather} onChange={(v) => onChange({ weather: v })} columns={3} />
                </SettingSection>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <SettingSection title="Camera">
                  <Segmented
                    options={[
                      { value: "chase" as const, label: "Chase" },
                      { value: "hood" as const, label: "Hood" },
                    ]}
                    value={settings.camera}
                    onChange={(v) => onChange({ camera: v })}
                    columns={2}
                  />
                </SettingSection>
                <SettingSection title="Camera shake">
                  <Segmented
                    options={[
                      { value: "on", label: "On" },
                      { value: "off", label: "Off" },
                    ]}
                    value={settings.shake ? "on" : "off"}
                    onChange={(v) => onChange({ shake: v === "on" })}
                    columns={2}
                  />
                </SettingSection>
              </div>
            </>
          )}

          {tab === "audio" && (
            <>
              <SettingSection title="Mix levels" note="Spatial 3D engine">
                <Slider label="Master" value={settings.master} onChange={(v) => onChange({ master: v })} />
                <Slider label="Music" value={settings.music} onChange={(v) => onChange({ music: v })} />
                <Slider label="Effects & engine" value={settings.sfx} onChange={(v) => onChange({ sfx: v })} />
              </SettingSection>
              <div className="border border-white/10 bg-black/20 p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-ice/80">Procedural soundtrack</p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-mute">
                  NIGHT SHIFT synthesises its score, engine note, rain, thunder and road FX live in your browser. No streaming, no downloads.
                  Headphones recommended for the spatial engine channel.
                </p>
              </div>
            </>
          )}

          {tab === "controls" && (
            <>
              <SettingSection title="Rider callsign" note="Saved locally">
                <input
                  value={callsign}
                  onChange={(e) => onCallsign(e.target.value.toUpperCase().slice(0, 12))}
                  placeholder="NOMAD-07"
                  className="h-11 w-full border border-white/12 bg-black/40 px-3 font-mono text-[12px] uppercase tracking-[0.18em] text-mint outline-none transition-colors focus:border-mint/60"
                />
              </SettingSection>
              <SettingSection title="Input">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute">Touch steering</span>
                  <button
                    onClick={() => onChange({ touchSteer: !settings.touchSteer })}
                    className={cn(
                      "relative h-6 w-11 border transition-colors",
                      settings.touchSteer ? "border-mint/50 bg-mint/25" : "border-white/15 bg-white/5"
                    )}
                    aria-pressed={settings.touchSteer}
                  >
                    <span
                      className={cn(
                        "absolute top-1/2 h-4 w-4 -translate-y-1/2 transition-all",
                        settings.touchSteer ? "left-6 bg-mint" : "left-1 bg-mute/60"
                      )}
                    />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-5 gap-y-2 pt-1">
                  {[
                    ["Steer", "A / D"],
                    ["Throttle", "W / ↑"],
                    ["Brake", "S / ↓"],
                    ["Boost", "SHIFT"],
                    ["Horn", "E"],
                    ["Camera", "C"],
                    ["Pause", "ESC"],
                    ["Restart run", "R"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-mute">{k}</span>
                      <Kbd>{v}</Kbd>
                    </div>
                  ))}
                </div>
              </SettingSection>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 p-4 sm:p-5">
          <div className="flex gap-2">
            <Btn variant="bare" size="sm" onClick={onDefaults} icon="refresh">
              Defaults
            </Btn>
            {inGame && (
              <Btn variant="danger" size="sm" onClick={onRestart} icon="refresh">
                Restart run
              </Btn>
            )}
          </div>
          <Btn variant="primary" onClick={onClose} icon="check">
            Apply & close
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- pause -------------------------------- */

export function PauseScreen({
  hud,
  settings,
  onChange,
  onResume,
  onRestart,
  onSettings,
  onMenu,
  onDefaults,
}: {
  hud: HudState;
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMenu: () => void;
  onDefaults: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-ink/70 p-4 backdrop-blur-md">
      <div className="glass clip-corner relative w-full max-w-3xl">
        <CornerMarks />
        <div className="grid gap-0 sm:grid-cols-[1fr_260px]">
          <div className="p-5 sm:p-7">
            <Eyebrow>Shift suspended</Eyebrow>
            <h2 className="mt-2 font-display text-[52px] font-bold uppercase leading-[0.85] tracking-tight text-ice sm:text-[64px]">
              Stand
              <br />
              <span className="text-mint">by</span>
            </h2>
            <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-mute">
              Engine idling. Your shift window remains at <span className="text-ice">{Math.ceil(hud.timeLeft)}s</span>.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { k: "Score", v: fmt(hud.score) },
                { k: "Distance", v: `${fmt(hud.distance)}m` },
                { k: "Routes", v: `${hud.gates}` },
              ].map((s) => (
                <div key={s.k} className="border border-white/10 bg-black/25 p-2.5">
                  <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-mute">{s.k}</div>
                  <div className="mt-1 font-mono text-[17px] tabular-nums text-ice">{s.v}</div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <Btn size="lg" onClick={onResume} icon="play" className="justify-between">
                Resume shift
                <span className="font-mono text-[9px] opacity-40">ESC</span>
              </Btn>
              <div className="grid grid-cols-2 gap-2">
                <Btn variant="ghost" onClick={onSettings} icon="settings">
                  Settings
                </Btn>
                <Btn variant="ghost" onClick={onRestart} icon="refresh">
                  Restart
                </Btn>
              </div>
              <Btn variant="bare" size="sm" onClick={onMenu} icon="chevron-left" className="mt-1 self-start">
                End shift · return to depot
              </Btn>
            </div>
          </div>

          <div className="border-t border-white/10 bg-black/25 p-5 sm:border-l sm:border-t-0">
            <Eyebrow className="mb-4">Quick audio</Eyebrow>
            <div className="space-y-4">
              <Slider label="Master" value={settings.master} onChange={(v) => onChange({ master: v })} />
              <Slider label="Music" value={settings.music} onChange={(v) => onChange({ music: v })} />
              <Slider label="Effects" value={settings.sfx} onChange={(v) => onChange({ sfx: v })} />
            </div>
            <div className="mt-5">
              <Segmented options={QUALITY_OPTIONS} value={settings.quality} onChange={(v) => onChange({ quality: v })} columns={3} label="Quality" />
            </div>
            <div className="mt-4 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.16em] text-mute">
              <span>Nitro</span>
              <span>{Math.round(hud.boost)}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full bg-white/10">
              <div className="h-full bg-mint" style={{ width: `${hud.boost}%` }} />
            </div>
            <Btn variant="bare" size="sm" onClick={onDefaults} className="mt-5 px-0" icon="refresh">
              Reset defaults
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- game over ----------------------------- */

export function GameOverScreen({
  result,
  scores,
  highlightId,
  isBest,
  onRestart,
  onMenu,
  onScores,
}: {
  result: RunResult;
  scores: HighScore[];
  highlightId?: string;
  isBest: boolean;
  onRestart: () => void;
  onMenu: () => void;
  onScores: () => void;
}) {
  const rank = scores.findIndex((s) => s.id === highlightId) + 1;
  const stats = [
    { k: "Distance", v: `${fmt(result.distance)} m`, icon: "route" as const },
    { k: "Parcels banked", v: fmt(result.parcels), icon: "package" as const },
    { k: "Drop gates", v: fmt(result.gates), icon: "gate" as const },
    { k: "Top speed", v: `${fmt(result.topSpeed)} km/h`, icon: "bolt" as const },
    { k: "Near misses", v: fmt(result.nearMisses), icon: "target" as const },
    { k: "District rank", v: rank > 0 ? `#${rank}` : "—", icon: "trophy" as const },
  ];
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-ink/75 p-3 backdrop-blur-md sm:items-center sm:p-6">
      <div className="grid w-full max-w-5xl gap-3 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="glass clip-corner relative anim-pop">
          <CornerMarks />
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <div className="flex items-center gap-2.5">
              <span className={cn("flex h-7 w-7 items-center justify-center border", result.reason === "wreck" ? "border-coral/40 bg-coral/10 text-coral" : "border-amber/40 bg-amber/10 text-amber")}>
                <Icon name={result.reason === "wreck" ? "skull" : "timer"} size={13} />
              </span>
              <div>
                <div className="font-mono text-[8px] uppercase tracking-[0.24em] text-mute">Shift terminated</div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ice/80">
                  {result.reason === "wreck" ? "FRAME INTEGRITY FAILURE" : "WINDOW EXPIRED"}
                </div>
              </div>
            </div>
            {isBest ? (
              <Badge tone="mint" className="anim-flare">
                <Icon name="trophy" size={10} /> New personal best
              </Badge>
            ) : (
              <Badge tone="mute">Session logged</Badge>
            )}
          </div>

          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <Eyebrow className="mb-2">Final run score</Eyebrow>
                <div className="font-mono text-[clamp(2.6rem,7vw,4.4rem)] font-bold leading-none tracking-tighter text-mint text-glow-mint">
                  {fmt(result.score)}
                </div>
              </div>
              <div className="flex gap-2">
                <Badge tone={result.reason === "wreck" ? "coral" : "amber"}>
                  <Icon name="bolt" size={9} /> {result.parcels} parcels
                </Badge>
                <Badge tone="cyan">
                  <Icon name="gate" size={9} /> {result.gates} gates
                </Badge>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {stats.map((s) => (
                <div key={s.k} className="group relative overflow-hidden border border-white/10 bg-black/30 p-3 transition-colors hover:border-mint/30">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-mute">{s.k}</span>
                    <Icon name={s.icon} size={11} className="text-mute/50" />
                  </div>
                  <div className="mt-1.5 font-mono text-[17px] font-medium tabular-nums text-ice">{s.v}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Btn size="lg" onClick={onRestart} icon="refresh" className="flex-1 justify-between">
                Ride again
                <span className="font-mono text-[9px] opacity-40">R</span>
              </Btn>
              <Btn variant="ghost" size="lg" onClick={onMenu} icon="chevron-left">
                Depot
              </Btn>
              <Btn variant="soft" size="lg" onClick={onScores} icon="trophy" title="Leaderboard" className="px-4">
                <span className="hidden sm:inline">Records</span>
              </Btn>
            </div>
          </div>
        </div>

        <div className="glass clip-corner flex flex-col p-5">
          <div className="flex items-center justify-between">
            <Eyebrow>Local leaderboard</Eyebrow>
            <Icon name="trophy" size={13} className="text-amber" />
          </div>
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.18em] text-mute/60">District 07 · all sessions</p>
          <div className="mt-4 flex-1">
            <ScoreTable scores={scores} limit={7} highlightId={highlightId} />
          </div>
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.16em] text-mute/60">
              Scores are stored on this device. No account, no cloud.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ leaderboard ---------------------------- */

export function ScoresScreen({ scores, onClose, onStart }: { scores: HighScore[]; onClose: () => void; onStart: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/85 p-4 backdrop-blur-lg" data-modal="true">
      <div className="glass clip-corner relative my-auto w-full max-w-xl">
        <CornerMarks />
        <div className="flex items-start justify-between border-b border-white/10 p-5">
          <div>
            <Eyebrow>District 07</Eyebrow>
            <h2 className="mt-1.5 font-display text-4xl font-bold uppercase leading-none tracking-tight text-ice">
              Hall of <span className="text-mint">speed</span>
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <IconBtn name="close" label="Close leaderboard" onClick={onClose} />
          </div>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-5">
          <ScoreTable scores={scores} limit={8} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-5">
          <div className="font-mono text-[8px] uppercase tracking-[0.18em] text-mute">
            Best run: <span className="text-mint">{scores.length ? fmt(scores[0].score) : "—"}</span>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={onClose}>
              Close
            </Btn>
            <Btn variant="primary" icon="play" onClick={onStart}>
              Ride now
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

