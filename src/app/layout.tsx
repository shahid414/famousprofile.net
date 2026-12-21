import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SplashScreen from "@/components/SplashScreen";
import { SITE_URL } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const oswald = Oswald({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-oswald", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ProfileBook - Discover Profiles of Famous People Worldwide",
    template: "%s | ProfileBook",
  },
  description:
    "Explore comprehensive profiles, career achievements, quick facts, awards, and biographies of famous people from every industry worldwide.",
  keywords: [
    "famous people",
    "celebrity profiles",
    "biographies",
    "world leaders",
    "scientists",
    "cricketers",
    "footballers",
    "actors",
    "singers",
    "inventors",
  ],
  authors: [{ name: "ProfileBook Editorial Team" }],
  creator: "ProfileBook",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "ProfileBook",
    title: "ProfileBook - Famous People Directory Worldwide",
    description:
      "Explore curated profiles, biographies, and career highlights of iconic figures from arts, science, sports, and business.",
    images: [{ url: "/logo-main-dark.png", width: 1200, height: 360, alt: "ProfileBook logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ProfileBook - Famous People Directory Worldwide",
    description:
      "Explore curated profiles, biographies, and career highlights of iconic figures worldwide.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "64x64", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon.png",
    apple: "/apple-touch-icon.png",
  },
  verification: {
    google: "googlef5c0a094e987a3bb",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Fixed dark design (reference-inspired palette sitewide).
                  document.documentElement.classList.add('dark');

                  if (sessionStorage.getItem('profilebook_splash_seen')) {
                    document.documentElement.classList.add('splash-hidden');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${SITE_URL}/#organization`,
                  name: "ProfileBook",
                  url: SITE_URL,
                  logo: {
                    "@type": "ImageObject",
                    url: `${SITE_URL}/logo-main-dark.png`,
                    width: 1200,
                    height: 360,
                  },
                },
                {
                  "@type": "WebSite",
                  "@id": `${SITE_URL}/#website`,
                  name: "ProfileBook",
                  url: SITE_URL,
                  publisher: { "@id": `${SITE_URL}/#organization` },
                },
              ],
            }),
          }}
        />
      </head>
      <body className={`${inter.variable} ${oswald.variable} font-sans min-h-screen flex flex-col antialiased`}>
        <SplashScreen />
        <Header />
        <main className="pb-content flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}

