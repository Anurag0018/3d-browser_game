import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/utils/cn";

type IconName =
  | "play"
  | "pause"
  | "arrow"
  | "settings"
  | "sound"
  | "mute"
  | "trophy"
  | "close"
  | "bolt"
  | "package"
  | "gate"
  | "shield"
  | "timer"
  | "route"
  | "refresh"
  | "help"
  | "camera"
  | "check"
  | "chevron-left"
  | "chevron-right"
  | "rain"
  | "wind"
  | "pin"
  | "target"
  | "wheel"
  | "skull";

const paths: Record<IconName, ReactNode> = {
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none" />,
  pause: <path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  settings: (
    <>
      <path d="M4 7h9m3 0h4M4 17h4m3 0h9" />
      <circle cx="15.5" cy="7" r="2.2" />
      <circle cx="9.5" cy="17" r="2.2" />
    </>
  ),
  sound: <path d="M4 9.5h3l4-3.5v12l-4-3.5H4v-5Zm11-1.2a5 5 0 0 1 0 7.4M17.6 5.6a8.4 8.4 0 0 1 0 12.8" />,
  mute: <path d="M4 9.5h3l4-3.5v12l-4-3.5H4v-5Zm11 .5 5 5m0-5-5 5" />,
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Zm2 12h6m-3-3v3M5 5H3v2a4 4 0 0 0 4 4m12-6h2v2a4 4 0 0 1-4 4" />
      <path d="M8 19h8" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  bolt: <path d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13l0-8Z" />,
  package: (
    <>
      <path d="M12 3 3.5 7.3v9.4L12 21l8.5-4.3V7.3L12 3Z" />
      <path d="M3.8 7.4 12 11.7l8.2-4.3M12 11.7V21M7.7 5.2l8.4 4.4" />
    </>
  ),
  gate: (
    <>
      <path d="M4 21V6h5v15M20 21V6h-5v15M4 6l4-3h8l4 3M3 21h18" />
      <path d="M10 8h4" />
    </>
  ),
  shield: <path d="M12 3 4.5 6v6c0 4.6 3.2 7.9 7.5 9 4.3-1.1 7.5-4.4 7.5-9V6L12 3Z" />,
  timer: (
    <>
      <circle cx="12" cy="13" r="7.5" />
      <path d="M12 9.5V13l2.5 2M9 2h6" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M8 18h5a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h5" />
    </>
  ),
  refresh: <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.2A2.6 2.6 0 0 1 14.7 10c0 1.8-2.7 2.1-2.7 4M12 17.4v.1" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  "chevron-left": <path d="m14 6-6 6 6 6" />,
  "chevron-right": <path d="m10 6 6 6-6 6" />,
  rain: <path d="M7 15a4 4 0 0 1 .6-8A5.5 5.5 0 0 1 18 8.5a3.5 3.5 0 0 1-.5 6.5M8.5 18l-1 2.5M12 18l-1 2.5M15.5 18l-1 2.5" />,
  wind: <path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7" />,
  pin: (
    <>
      <path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M12 3.5v6M5 16l5.5-2M19 16l-5.5-2" />
    </>
  ),
  skull: (
    <>
      <path d="M5.5 11a6.5 6.5 0 1 1 13 0v3.2L16 17v3H8v-3l-2.5-2.8V11Z" />
      <circle cx="9.3" cy="11" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="14.7" cy="11" r="1.4" fill="currentColor" stroke="none" />
      <path d="M10 20v-2m4 2v-2" />
    </>
  ),
};

export function Icon({
  name,
  className,
  size = 18,
  strokeWidth = 1.6,
}: {
  name: IconName;
  className?: string;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function Btn({
  children,
  onClick,
  variant = "primary",
  size = "md",
  icon,
  trailing,
  className,
  disabled,
  title,
}: {
  children?: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "soft" | "danger" | "bare";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  trailing?: IconName;
  className?: string;
  disabled?: boolean;
  title?: string;
}) {
  const variants = {
    primary:
      "bg-mint text-ink hover:bg-[#8bffe6] shadow-[0_0_28px_-4px_rgba(95,245,208,0.55)] hover:shadow-[0_0_40px_-2px_rgba(95,245,208,0.7)]",
    ghost:
      "border border-white/15 bg-white/[0.03] text-ice hover:border-mint/60 hover:bg-mint/[0.08] hover:text-white",
    soft: "bg-white/[0.06] text-ice border border-white/10 hover:bg-white/[0.1]",
    danger: "border border-coral/40 bg-coral/10 text-coral hover:bg-coral/20",
    bare: "text-mute hover:text-ice",
  } as const;
  const sizes = {
    sm: "h-9 gap-2 px-3.5 text-[11px]",
    md: "h-11 gap-2.5 px-5 text-[12px]",
    lg: "h-14 gap-3 px-7 text-[13px]",
  } as const;
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group inline-flex items-center justify-center whitespace-nowrap font-mono font-medium uppercase tracking-[0.18em] transition-all duration-200 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40",
        variant !== "bare" && "clip-button",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {icon && <Icon name={icon} size={size === "lg" ? 17 : 14} />}
      {children}
      {trailing && (
        <Icon name={trailing} size={size === "lg" ? 17 : 14} className="transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  );
}

export function IconBtn({
  name,
  onClick,
  label,
  active,
  className,
  size = 18,
}: {
  name: IconName;
  onClick?: () => void;
  label: string;
  active?: boolean;
  className?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-10 w-10 items-center justify-center border transition-colors",
        active
          ? "border-mint/50 bg-mint/10 text-mint"
          : "border-white/12 bg-black/20 text-mute hover:border-white/30 hover:text-ice",
        className
      )}
    >
      <Icon name={name} size={size} />
    </button>
  );
}

export function Slider({
  label,
  value,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("block", disabled && "pointer-events-none opacity-40")}>
      <div className="mb-2.5 flex items-baseline justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-ice">{Math.round(value * 100)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--pct": `${value * 100}%` } as CSSProperties}
        className="w-full cursor-pointer"
      />
      {hint && <p className="mt-2 text-[10px] leading-relaxed text-mute/70">{hint}</p>}
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  columns = 4,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
  columns?: number;
}) {
  return (
    <div>
      {label && <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">{label}</p>}
      <div
        className="grid gap-1 border border-white/10 bg-black/30 p-1"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))` }}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 px-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-all",
              value === o.value
                ? "bg-mint/90 text-ink shadow-[0_0_18px_-4px_rgba(95,245,208,0.7)]"
                : "text-mute hover:bg-white/5 hover:text-ice"
            )}
          >
            {o.icon && <Icon name={o.icon} size={12} />}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Kbd({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-[3px] border border-white/15 bg-white/[0.06] px-1.5 font-mono text-[10px] uppercase text-ice/90 shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_2px_0_rgba(0,0,0,0.4)]",
        wide && "min-w-14"
      )}
    >
      {children}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5 font-mono text-[9px] uppercase tracking-[0.3em] text-mute", className)}>
      <span className="h-1 w-1 rotate-45 bg-mint/80" />
      {children}
    </div>
  );
}

export function Meter({
  value,
  max = 100,
  tone = "mint",
  segments = 20,
  height = "h-1.5",
}: {
  value: number;
  max?: number;
  tone?: "mint" | "amber" | "coral" | "cyan";
  segments?: number;
  height?: string;
}) {
  const activeCount = Math.round((Math.max(0, Math.min(1, value / max))) * segments);
  const colors = { mint: "bg-mint", amber: "bg-amber", coral: "bg-coral", cyan: "bg-cyan" };
  return (
    <div className={cn("flex gap-[2px]", height)}>
      {Array.from({ length: segments }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "flex-1 transition-colors duration-150",
            i < activeCount ? colors[tone] : "bg-white/10",
            i < activeCount && tone === "mint" && "shadow-[0_0_6px_rgba(95,245,208,0.55)]"
          )}
        />
      ))}
    </div>
  );
}

export function Badge({
  children,
  tone = "mint",
  className,
}: {
  children: ReactNode;
  tone?: "mint" | "amber" | "coral" | "cyan" | "mute";
  className?: string;
}) {
  const tones = {
    mint: "border-mint/30 bg-mint/10 text-mint",
    amber: "border-amber/30 bg-amber/10 text-amber",
    coral: "border-coral/30 bg-coral/10 text-coral",
    cyan: "border-cyan/30 bg-cyan/10 text-cyan",
    mute: "border-white/12 bg-white/5 text-mute",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em]",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function CornerMarks({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0", className)}>
      <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-mint/40" />
      <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-mint/40" />
      <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-mint/40" />
      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-mint/40" />
    </div>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-9 w-9 items-center justify-center border border-mint/40 bg-mint/[0.08]">
        <span className="absolute inset-[3px] border border-mint/15" />
        <span className="font-display text-[17px] font-bold leading-none tracking-tight text-mint">N</span>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-[15px] font-semibold uppercase tracking-[0.24em] text-ice">Night Shift</div>
          <div className="mt-1 font-mono text-[8px] uppercase tracking-[0.28em] text-mute">Courier protocol</div>
        </div>
      )}
    </div>
  );
}
