import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

const siteUrl = "https://granthenderson.net";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Grant Henderson — Software, AI & Robotics",
    template: "%s — Grant Henderson",
  },
  description:
    "Computer Science student at USF building software at the intersection of AI, robotics, automation, and real-world operations. Builder of FitTracker, MillTracker, and internal tools at TIFP.",
  keywords: [
    "Grant Henderson",
    "software engineer",
    "computer science",
    "USF",
    "robotics",
    "AI",
    "automation",
    "full-stack developer",
  ],
  openGraph: {
    title: "Grant Henderson — Software, AI & Robotics",
    description:
      "CS student at USF who ships real tools: fitness tracking, business automation, and robot learning research.",
    url: siteUrl,
    siteName: "Grant Henderson",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Grant Henderson — Software, AI & Robotics",
    description:
      "CS student at USF who ships real tools: fitness tracking, business automation, and robot learning research.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${sans.variable} ${display.variable} ${mono.variable} font-sans`}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
