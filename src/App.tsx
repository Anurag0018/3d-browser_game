import { useCallback, useEffect, useRef, useState } from "react";
import { GameAudio } from "@/game/audio";
import { NightShiftGame } from "@/game/Game";
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  emptyHud,
  loadCallsign,
  loadHighScores,
  loadSettings,
  saveCallsign,
  saveHighScore,
  saveSettings,
  type GamePhase,
  type GameSettings,
  type HighScore,
  type HudState,
  type RunResult,
} from "@/game/types";
import { Hud, type Toast } from "@/components/Hud";
import {
  BriefingScreen,
  GameOverScreen,
  LoadingScreen,
  MenuScreen,
  PauseScreen,
  ScoresScreen,
  SettingsScreen,
} from "@/components/Screens";

type Overlay = "settings" | "briefing" | "scores" | null;

function bootstrapSettings(): GameSettings {
  const s = loadSettings();
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (!stored && window.matchMedia("(pointer: coarse)").matches) {
      s.quality = "medium";
    }
  } catch {
    /* ignore */
  }
  return s;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<NightShiftGame | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const settingsRef = useRef<GameSettings>(bootstrapSettings());
  const callsignRef = useRef<string>(loadCallsign());
  const scoresRef = useRef<HighScore[]>(loadHighScores());
  const toastId = useRef(0);
  const toastTimers = useRef<number[]>([]);

  const [phase, setPhase] = useState<GamePhase>("loading");
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState("Booting render core");
  const [hud, setHud] = useState<HudState>(emptyHud());
  const [settings, setSettings] = useState<GameSettings>(settingsRef.current);
  const [scores, setScores] = useState<HighScore[]>(scoresRef.current);
  const [callsign, setCallsign] = useState<string>(callsignRef.current);
  const [result, setResult] = useState<RunResult | null>(null);
  const [highlightId, setHighlightId] = useState<string | undefined>(undefined);
  const [isBest, setIsBest] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [impact, setImpact] = useState<{ id: number; tone: "damage" | "lightning" } | null>(null);
  const [muted, setMuted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);

  const pushToast = useCallback((label: string, sub: string | undefined, tone: Toast["tone"]) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, label, sub, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2300);
    toastTimers.current.push(timer);
  }, []);

  const pushImpact = useCallback((tone: "damage" | "lightning") => {
    const id = ++toastId.current;
    setImpact({ id, tone });
    window.setTimeout(() => setImpact((cur) => (cur && cur.id === id ? null : cur)), 950);
  }, []);

  /* --------------------------- engine lifecycle -------------------------- */
  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0);
    const el = mountRef.current;
    if (!el) return;
    let cancelled = false;

    const audio = new GameAudio();
    audioRef.current = audio;
    audio.setVolumes(settingsRef.current.master, settingsRef.current.music, settingsRef.current.sfx);

    let game: NightShiftGame;
    try {
      game = new NightShiftGame(el, {
        settings: settingsRef.current,
        audio,
        callbacks: {
          onProgress: (pct, n) => {
            if (cancelled) return;
            setProgress(pct);
            setNote(n);
          },
          onReady: () => {
            if (cancelled) return;
            window.setTimeout(() => {
              if (!cancelled) setPhase("menu");
            }, 420);
          },
          onHud: (s) => {
            if (!cancelled) setHud(s);
          },
          onEvent: (e) => {
            if (cancelled) return;
            if (e.kind === "toast") pushToast(e.label, e.sub, e.tone ?? "mint");
            else if (e.kind === "damage") pushImpact("damage");
          },
          onLightning: () => {
            if (!cancelled) pushImpact("lightning");
          },
          onGameOver: (r) => {
            if (cancelled) return;
            const prevBest = scoresRef.current[0]?.score ?? 0;
            const list = saveHighScore(r, callsignRef.current);
            scoresRef.current = list;
            setScores(list);
            setResult(r);
            setIsBest(r.score > prevBest && r.score > 0);
            setHighlightId(list.find((s) => s.date === r.date && s.score === r.score)?.id);
          },
          onPhase: (p) => {
            if (cancelled) return;
            setPhase(p);
            if (p === "playing") setOverlay(null);
          },
        },
      });
      gameRef.current = game;
      (window as unknown as { __NS__?: unknown }).__NS__ = game;
      void game.init().catch((err: unknown) => {
        console.error(err);
        if (!cancelled) setFatal("The renderer failed to initialise. WebGL 2 with hardware acceleration is required.");
      });
    } catch (err) {
      console.error(err);
      setFatal("Your browser could not create a WebGL context. Enable hardware acceleration and reload.");
    }

    return () => {
      cancelled = true;
      game?.dispose();
      audio.stop();
      gameRef.current = null;
      audioRef.current = null;
      toastTimers.current.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------ settings ------------------------------- */
  useEffect(() => {
    gameRef.current?.applySettings(settings);
    audioRef.current?.setVolumes(settings.master, settings.music, settings.sfx);
  }, [settings]);

  const changeSettings = useCallback((patch: Partial<GameSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    saveSettings(next);
    setSettings(next);
  }, []);

  const updateCallsign = useCallback((v: string) => {
    callsignRef.current = v;
    setCallsign(v);
    saveCallsign(v);
  }, []);

  const toggleSound = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      audioRef.current?.unlock();
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  /* ------------------------------ actions -------------------------------- */
  const startRun = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.setMuted(muted);
    setOverlay(null);
    setResult(null);
    setHighlightId(undefined);
    setIsBest(false);
    gameRef.current?.startRun();
  }, [muted]);

  const goMenu = useCallback(() => {
    setOverlay(null);
    setResult(null);
    gameRef.current?.toMenu();
  }, []);

  /* --------------------------- global shortcuts -------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "KeyM") {
        toggleSound();
        return;
      }
      if (overlay) {
        if (e.code === "Escape") {
          e.preventDefault();
          setOverlay(null);
        }
        return;
      }
      if (phase === "menu" && (e.code === "Enter" || e.code === "NumpadEnter")) {
        e.preventDefault();
        startRun();
      } else if (phase === "gameover" && (e.code === "KeyR" || e.code === "Enter")) {
        e.preventDefault();
        startRun();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, phase, startRun, toggleSound]);

  const best = scores[0]?.score ?? 0;
  const inGame = phase === "playing" || phase === "paused";

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-ink text-ice">
      <div ref={mountRef} className="absolute inset-0" />

      {/* fixed cinematic frame lines */}
      <div className="pointer-events-none absolute inset-0 z-10 hidden lg:block">
        <span className="absolute left-4 top-1/2 h-16 w-px -translate-y-1/2 bg-gradient-to-b from-transparent via-white/25 to-transparent" />
        <span className="absolute right-4 top-1/2 h-16 w-px -translate-y-1/2 bg-gradient-to-b from-transparent via-white/25 to-transparent" />
      </div>

      {fatal && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-ink p-6">
          <div className="glass clip-corner max-w-md p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center border border-coral/40 text-coral">
              <span className="font-mono text-lg">!</span>
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold uppercase text-ice">Renderer offline</h1>
            <p className="mt-2 text-sm leading-relaxed text-mute">{fatal}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 h-11 w-full bg-mint px-5 font-mono text-[11px] uppercase tracking-[0.2em] text-ink"
            >
              Retry boot
            </button>
          </div>
        </div>
      )}

      {phase === "loading" && !fatal && <LoadingScreen progress={progress} note={note} />}

      {phase === "menu" && !fatal && (
        <MenuScreen
          scores={scores}
          settings={settings}
          callsign={callsign}
          muted={muted}
          onStart={startRun}
          onBriefing={() => setOverlay("briefing")}
          onSettings={() => setOverlay("settings")}
          onScores={() => setOverlay("scores")}
          onToggleSound={toggleSound}
        />
      )}

      {inGame && (
        <Hud
          hud={hud}
          best={best}
          isTouch={isTouch}
          muted={muted}
          toasts={toasts}
          impact={impact}
          onPause={() => gameRef.current?.pause()}
          onToggleSound={toggleSound}
          onCamera={() => changeSettings({ camera: settings.camera === "chase" ? "hood" : "chase" })}
          onSteer={(v) => gameRef.current?.setSteer(v)}
          onBoost={(v) => gameRef.current?.setBoost(v)}
          onBrake={(v) => gameRef.current?.setBrake(v)}
        />
      )}

      {phase === "paused" && (
        <PauseScreen
          hud={hud}
          settings={settings}
          onChange={changeSettings}
          onResume={() => gameRef.current?.resume()}
          onRestart={startRun}
          onSettings={() => setOverlay("settings")}
          onMenu={goMenu}
          onDefaults={() => changeSettings(DEFAULT_SETTINGS)}
        />
      )}

      {phase === "gameover" && result && (
        <GameOverScreen
          result={result}
          scores={scores}
          highlightId={highlightId}
          isBest={isBest}
          onRestart={startRun}
          onMenu={goMenu}
          onScores={() => setOverlay("scores")}
        />
      )}

      {overlay === "briefing" && <BriefingScreen onClose={() => setOverlay(null)} onStart={startRun} />}

      {overlay === "scores" && (
        <ScoresScreen
          scores={scores}
          onClose={() => setOverlay(null)}
          onStart={() => {
            setOverlay(null);
            startRun();
          }}
        />
      )}

      {overlay === "settings" && (
        <SettingsScreen
          settings={settings}
          onChange={changeSettings}
          onClose={() => setOverlay(null)}
          callsign={callsign}
          onCallsign={updateCallsign}
          onDefaults={() => changeSettings(DEFAULT_SETTINGS)}
          onRestart={startRun}
          inGame={inGame}
        />
      )}

      {phase === "loading" && !fatal && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[51] h-px bg-gradient-to-r from-transparent via-mint/40 to-transparent" />
      )}
    </div>
  );
}
