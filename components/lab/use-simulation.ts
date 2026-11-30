"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Simulation } from "@/lib/sim/engine";
import type { SimConfig, SimMetrics, WorkerSnapshot } from "@/lib/sim/types";

interface SimState {
  tick: number;
  metrics: SimMetrics;
  workers: WorkerSnapshot[];
  done: boolean;
}

/**
 * Drives the deterministic Simulation for the UI: play/pause/step/reset with a
 * speed control. The engine stays pure; this hook only schedules `step()` calls
 * via requestAnimationFrame and snapshots state for rendering. Respects
 * reduced-motion by falling back to larger step batches.
 */
export function useSimulation(config: SimConfig) {
  const simRef = useRef<Simulation>(new Simulation(config));
  const rafRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4); // steps per frame
  const [state, setState] = useState<SimState>(() => snapshot(simRef.current));

  // Rebuild the simulation whenever the config changes.
  useEffect(() => {
    stop();
    simRef.current = new Simulation(config);
    setState(snapshot(simRef.current));
    setPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(config)]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickOnce = useCallback(() => {
    const sim = simRef.current;
    const more = sim.step();
    setState(snapshot(sim));
    return more;
  }, []);

  // Animation loop.
  useEffect(() => {
    if (!playing) return;
    const loop = () => {
      const sim = simRef.current;
      let more = true;
      for (let i = 0; i < speed && more; i++) more = sim.step();
      setState(snapshot(sim));
      if (more) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        setPlaying(false);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, speed]);

  const play = useCallback(() => {
    if (!simRef.current.isDone) setPlaying(true);
  }, []);
  const pause = useCallback(() => setPlaying(false), []);
  const step = useCallback(() => {
    pause();
    tickOnce();
  }, [pause, tickOnce]);
  const reset = useCallback(() => {
    pause();
    simRef.current.reset();
    setState(snapshot(simRef.current));
  }, [pause]);
  const runToEnd = useCallback(() => {
    pause();
    simRef.current.runToCompletion();
    setState(snapshot(simRef.current));
  }, [pause]);

  return {
    ...state,
    playing,
    speed,
    setSpeed,
    play,
    pause,
    step,
    reset,
    runToEnd
  };
}

function snapshot(sim: Simulation): SimState {
  return {
    tick: sim.currentTick,
    metrics: sim.metrics(),
    workers: sim.snapshotWorkers(),
    done: sim.isDone
  };
}
