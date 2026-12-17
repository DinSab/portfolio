import { useState, useEffect, useCallback } from 'react';
import { activeRides, demoRides, position, type Feed, type Ride, type Filter } from './traffic';

export function useTraffic(playing: boolean) {
  const [feed, setFeed] = useState<Feed | null>();
  const [clock, setClock] = useState(0);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [demo, setDemo] = useState(false);
  const [preview, setPreview] = useState<Ride>();
  const [id, setId] = useState<string>();
  const [following, follow] = useState(false);
  const [retry, setRetry] = useState(0);
  // A paused map must keep the schedule that belongs to its frozen clock.
  const frozen = !playing && !!feed;

  useEffect(() => {
    if (frozen) return;
    const controller = new AbortController();
    let pending = false,
      requested = 0;
    const load = async () => {
      if (pending || document.hidden || Date.now() - requested < 30000) return;
      pending = true;
      requested = Date.now();
      try {
        const response = await fetch('/api/st-gallen/traffic', { signal: controller.signal });
        if (!response.ok) throw new Error('No service');
        const value: Feed = await response.json();
        if (
          !value ||
          !Array.isArray(value.rides) ||
          !Number.isFinite(value.updated) ||
          Math.abs(Date.now() / 1000 - value.updated) > 150
        )
          throw new Error('Expired feed');
        if (!controller.signal.aborted) {
          setFeed(value);
          setFailed(false);
          setClock((c) => c || Date.now() / 1000);
        }
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true);
          setFeed(null);
        }
      } finally {
        pending = false;
      }
    };
    void load();
    const timer = window.setInterval(load, 60000);
    document.addEventListener('visibilitychange', load, { signal: controller.signal });
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [retry, frozen]);
  useEffect(() => {
    if (!playing) return;
    function tick() {
      if (!document.hidden) setClock(Date.now() / 1000);
    }
    const first = requestAnimationFrame(tick);
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [playing]);

  const simulated = demo || feed === null;
  const now = clock || feed?.updated || 0;
  const raw = simulated ? demoRides : (feed?.rides ?? []);
  const active = simulated ? raw : activeRides(raw, now);
  const matches = (ride: Ride) => filter === 'all' || ride.kind === filter;
  const visible = active.filter(matches);
  const rides = preview ? [preview] : visible;
  const chosen = rides.find((r) => r.id === id);
  const selected =
    chosen ??
    rides.find((r) => !r.arrival && r.track && (r.calls.at(-1)?.leave ?? 0) > now + 35) ??
    rides[0];
  const tracking = following && !!chosen;
  const fleet = { rides, selected, demo: simulated || !!preview, now };
  const choose = useCallback((next: string) => {
    setId(next);
    follow(true);
  }, []);
  const release = useCallback(() => follow(false), []);
  function reset() {
    setId(undefined);
    follow(false);
    setPreview(undefined);
  }
  function selectRide(r: Ride) {
    if (!r.track) return;
    setPreview(!simulated && !position(r, now) ? r : undefined);
    choose(r.id);
  }
  function changeFilter(value: Filter) {
    reset();
    setFilter(value);
  }
  function toggleDemo() {
    reset();
    if (failed) setRetry((n) => n + 1);
    setDemo(!simulated);
  }
  return {
    feed,
    failed,
    filter,
    changeFilter,
    preview,
    simulated,
    toggleDemo,
    now,
    raw,
    active,
    visible,
    selected,
    fleet,
    choose,
    selectRide,
    reset,
    release,
    tracking,
  };
}
export type Traffic = ReturnType<typeof useTraffic>;
