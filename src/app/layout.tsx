import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/albert-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { ToastProvider } from "@/components/toast";
import { QuickSwitcher } from "@/components/QuickSwitcher";

export const metadata: Metadata = {
  title: { default: "BoardStuff", template: "%s · BoardStuff" },
  description:
    "A free, open-source Trello alternative. Unlimited boards, every feature on, self-hosted and local-first.",
};

/** Applies the saved (or system) theme before first paint — no flash. */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("boardstuff-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          {children}
          <QuickSwitcher />
        </ToastProvider>
      </body>
    </html>
  );
}
