import { useCallback, useEffect, useRef, useState } from "react";

const DOWNLOAD_PATH = "/31120037-5mb.jpg";
const PING_PATH = "/dots.svg";
const FALLBACK_DOWNLOAD_BYTES = 4_995_374;
const UI_UPDATE_INTERVAL_MS = 100;

type Phase = "idle" | "running" | "done" | "error";

interface SpeedResult {
  mbps: number;
  kbps: number;
  bps: number;
  bytes: number;
  seconds: number;
  latencyMs: number;
}

const rateFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const formatSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

const getRating = (mbps: number) => {
  if (mbps >= 100) {
    return {
      label: "Excellent",
      className: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/30",
    };
  }
  if (mbps >= 50) {
    return {
      label: "Fast",
      className: "bg-sky-400/10 text-sky-300 ring-sky-400/30",
    };
  }
  if (mbps >= 20) {
    return {
      label: "Good",
      className: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/30",
    };
  }
  if (mbps >= 5) {
    return {
      label: "Fair",
      className: "bg-amber-400/10 text-amber-300 ring-amber-400/30",
    };
  }
  return {
    label: "Slow",
    className: "bg-rose-400/10 text-rose-300 ring-rose-400/30",
  };
};

const BoltIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.8}
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z"
    />
  </svg>
);

const Detail = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5">
    <dt className="text-[0.7rem] uppercase tracking-wider text-slate-500">
      {label}
    </dt>
    <dd className="mt-0.5 font-display text-sm font-semibold tabular-nums text-slate-200">
      {value}
    </dd>
  </div>
);

export default function Home() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<SpeedResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [liveMbps, setLiveMbps] = useState(0);
  const [progress, setProgress] = useState(0);
  const [transferred, setTransferred] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const runSpeedTest = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("running");
    setError(null);
    setResult(null);
    setLiveMbps(0);
    setProgress(0);
    setTransferred(0);
    setLatencyMs(null);

    try {
      const pingStart = performance.now();
      const ping = await fetch(`${PING_PATH}?ping=${Date.now()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      await ping.arrayBuffer();
      const measuredLatency = performance.now() - pingStart;
      setLatencyMs(measuredLatency);

      const response = await fetch(`${DOWNLOAD_PATH}?t=${Date.now()}`, {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Download failed with HTTP ${response.status}.`);
      }

      const contentLengthHeader = response.headers.get("content-length");
      const parsedLength = contentLengthHeader ? Number(contentLengthHeader) : NaN;
      const totalBytes =
        Number.isFinite(parsedLength) && parsedLength > 0
          ? parsedLength
          : FALLBACK_DOWNLOAD_BYTES;

      let downloaded = 0;
      let startedAt = performance.now();
      let lastPaint = 0;

      const reader = response.body?.getReader();
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;

          if (downloaded === 0) startedAt = performance.now();
          downloaded += value.byteLength;

          const now = performance.now();
          const elapsed = (now - startedAt) / 1000;
          if (now - lastPaint >= UI_UPDATE_INTERVAL_MS || downloaded >= totalBytes) {
            lastPaint = now;
            setTransferred(downloaded);
            setProgress(Math.min(100, (downloaded / totalBytes) * 100));
            if (elapsed > 0) setLiveMbps((downloaded * 8) / elapsed / 1e6);
          }
        }
      } else {
        const blob = await response.blob();
        downloaded = blob.size;
      }

      const seconds = (performance.now() - startedAt) / 1000;
      if (downloaded === 0 || seconds <= 0) {
        throw new Error("The test finished before any data could be measured.");
      }

      const bps = (downloaded * 8) / seconds;
      setResult({
        mbps: bps / 1e6,
        kbps: bps / 1e3,
        bps,
        bytes: downloaded,
        seconds,
        latencyMs: measuredLatency,
      });
      setTransferred(downloaded);
      setProgress(100);
      setPhase("done");
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while running the test."
      );
      setPhase("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, []);

  const displayedMbps =
    phase === "running" ? liveMbps : (result?.mbps ?? 0);
  const rating = phase === "done" && result ? getRating(result.mbps) : null;

  const statusText =
    phase === "running"
      ? progress === 0
        ? "Measuring latency…"
        : "Downloading the test file…"
      : phase === "done"
        ? "Test complete. Run it again to re-measure."
        : phase === "error"
          ? "The test failed. Check your connection and try again."
          : "Measure how quickly this device can download data.";

  const buttonLabel =
    phase === "running"
      ? "Testing…"
      : phase === "done"
        ? "Test again"
        : "Start test";

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -bottom-52 -left-32 h-[28rem] w-[28rem] rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -right-32 top-1/3 h-[24rem] w-[24rem] rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <main className="relative w-full max-w-xl">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-10">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 ring-1 ring-inset ring-sky-400/30">
                <BoltIcon className="h-5 w-5 text-sky-300" />
              </span>
              <div>
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-slate-400">
                  Speedtest
                </p>
                <h1 className="font-display text-lg font-bold text-white">
                  Download speed test
                </h1>
              </div>
            </div>
            {rating && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${rating.className}`}
              >
                {rating.label}
              </span>
            )}
          </header>

          <div className="mt-10 text-center" aria-live="polite">
            <div className="flex items-end justify-center gap-2">
              <span className="font-display text-6xl font-bold tabular-nums text-white sm:text-7xl">
                {rateFormatter.format(displayedMbps)}
              </span>
              <span className="mb-2 text-sm font-semibold uppercase tracking-widest text-slate-400">
                Mbps
              </span>
            </div>
            <p className="mt-3 min-h-[1.5rem] text-sm text-slate-400">{statusText}</p>
          </div>

          <div className="mt-6">
            <div
              className="h-2 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label="Speed test progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300 transition-[width] duration-150 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                {phase === "running"
                  ? `${Math.round(progress)}% · ${formatSize(transferred)} downloaded`
                  : phase === "done" && result
                    ? `Downloaded ${formatSize(result.bytes)}`
                    : "Ready"}
              </span>
              <span>
                {latencyMs !== null
                  ? `Latency ${Math.round(latencyMs)} ms`
                  : "Latency —"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={runSpeedTest}
            disabled={phase === "running"}
            className="mt-6 w-full rounded-xl bg-sky-500 px-6 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-sky-400 focus-visible:bg-sky-400 disabled:cursor-not-allowed disabled:bg-sky-500/40 disabled:text-white/60"
          >
            {buttonLabel}
          </button>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-4 text-sm">
            <span className="text-xs text-slate-500">Download throughput only</span>
            {result && (
              <button
                type="button"
                onClick={() => setShowDetails((value) => !value)}
                aria-expanded={showDetails}
                className="font-display text-xs font-semibold uppercase tracking-wider text-sky-300 transition-colors hover:text-sky-200"
              >
                {showDetails ? "Hide details" : "Show details"}
              </button>
            )}
          </div>

          {showDetails && result && (
            <dl className="mt-4 grid animate-fade-in grid-cols-2 gap-3 sm:grid-cols-3">
              <Detail label="Latency" value={`${integerFormatter.format(result.latencyMs)} ms`} />
              <Detail label="Downloaded" value={formatSize(result.bytes)} />
              <Detail label="Duration" value={`${result.seconds.toFixed(2)} s`} />
              <Detail label="Kbps" value={rateFormatter.format(result.kbps)} />
              <Detail label="bits/s" value={integerFormatter.format(result.bps)} />
              <Detail label="Size" value={`${integerFormatter.format(result.bytes)} bytes`} />
            </dl>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Results are measured in your browser. Actual speed may vary with your
          device, Wi-Fi, and network conditions.
        </p>
      </main>
    </div>
  );
}
