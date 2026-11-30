import { AgentationToolbar } from "@/components/providers/agentation-toolbar";
import { NumberInputWheelGuard } from "@/components/providers/number-input-wheel-guard";
import { ThemeColorSync } from "@/components/providers/theme-color-sync";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "./query-provider";
import "./globals.css";
import "./sheet-exit-pointer-guard.css";
import type { Metadata, Viewport } from "next";
import { Geist, Inter } from "next/font/google";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Granite" },
  applicationName: "Granite ERP",
  robots: { follow: false, index: false },
};

export const viewport: Viewport = {
  themeColor: [
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
    { color: "#18181b", media: "(prefers-color-scheme: dark)" },
  ],
  viewportFit: "cover",
};

const geistHeading = Geist({ subsets: ["latin"], variable: "--font-heading" });

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      className={cn("h-full antialiased", "font-sans", inter.variable, geistHeading.variable)}
      lang="en"
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <NumberInputWheelGuard />
          <ThemeColorSync />
          <QueryProvider>{children}</QueryProvider>
        </ThemeProvider>
        <AgentationToolbar />
      </body>
    </html>
  );
}
