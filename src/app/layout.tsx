import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Inter, Instrument_Serif } from "next/font/google";
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});
const instrumentSerif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-instrument" });

export const metadata: Metadata = {
  title: {
    default: "UDAAN",
    template: "%s | UDAAN",
  },
  description:
    "Discover study, work, and professional opportunities abroad. AI-mentored, India-focused.",
  keywords: [
    "study abroad",
    "scholarships",
    "international opportunities",
    "Indian students",
    "MS programs",
  ],
  authors: [{ name: "UDAAN" }],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://borderless.example",
    siteName: "UDAAN",
    title: "UDAAN",
    description:
      "Discover study, work, and professional opportunities abroad. AI-mentored, India-focused.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

/**
 * Apply the stored theme on the server-rendered HTML so the first paint
 * is already in the correct colour scheme (no flash of wrong theme). The
 * script reads the localStorage value set by ThemeToggle; if absent, it
 * defers to the system preference via matchMedia.
 */
const themeScript = `
(function() {
  try {
    var stored = localStorage.getItem('bo-theme');
    var resolved;
    if (stored === 'light' || stored === 'dark') {
      resolved = stored;
    } else {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (resolved === 'dark') document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = resolved;
  } catch (_) {}
})();
`;

import { Providers } from "@/components/Providers";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", inter.variable, instrumentSerif.variable)}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-white font-sans text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
