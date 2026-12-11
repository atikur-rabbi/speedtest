import type { AppProps } from "next/app";
import NextHead from "components/NextHead";
import NextProgress from "components/NextProgress";
import "styles/index.css";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <main className="relative w-full overflow-x-hidden">
      <NextProgress />
      <NextHead
        title="Speedtest — Check your download speed"
        description="Measure your download speed, latency, and throughput right in the browser."
      />
      <Component {...pageProps} />
    </main>
  );
}
