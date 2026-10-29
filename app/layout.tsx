import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GatherWise — Plan celebrations thoughtfully",
    template: "%s · GatherWise",
  },
  description:
    "GatherWise turns a date, guest count and budget into a practical, editable event plan — budget, timeline, vendors and ideas — with constraint-aware replanning.",
  applicationName: "GatherWise",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-plum-900 focus:px-4 focus:py-2 focus:text-ivory-50"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
