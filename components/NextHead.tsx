import Head from "next/head";

interface NextHeadProps {
  title?: string;
  description?: string;
  locale?: string;
}

const NextHead = ({
  title = "Speedtest Page",
  description = "Test network speeds",
  locale = "en",
}: NextHeadProps) => (
  <Head>
    <title>{title}</title>
    <meta name="description" content={description} />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#020617" />

    <meta property="og:type" content="website" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:locale" content={locale} />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />

    <link rel="icon" href="/favicon.ico" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link
      href="https://fonts.googleapis.com/css2?family=Mallanna&family=Raleway:wght@700;800&display=swap"
      rel="stylesheet"
    />
  </Head>
);

export default NextHead;
