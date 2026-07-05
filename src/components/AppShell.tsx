import Header from "@/components/Header";
import Footer from "@/components/Footer";

/**
 * Top-level app shell. Renders the header, the page content, and the
 * footer. Pages render inside the `<main>` so they can use any layout
 * (full-bleed, centred, sidebar, etc.) by setting the className on their
 * own root element.
 *
 * The skip-link is the first focusable element in the DOM so keyboard
 * users can jump past the navigation.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-brand-600 focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to main content
      </a>
      <Header />
      <main id="main" className="min-h-[calc(100vh-4rem)]">
        {children}
      </main>
      <Footer />
    </>
  );
}
