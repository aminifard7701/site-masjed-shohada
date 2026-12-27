import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.siteName, template: `%s | ${s.siteName}` },
    description: s.siteTagline,
    icons: s.logoMediaId ? { icon: `/media/${s.logoMediaId}/thumb` } : { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f2e8" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0d0c" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const s = await getSettings();
  const fontId = /^[0-9a-f-]{36}$/.test(s.fontMediaId || "") ? s.fontMediaId : "";
  const fontExt = ["woff2", "woff", "ttf"].includes(s.fontMediaExt || "") ? s.fontMediaExt : "";
  const fontFormat = fontExt === "woff2" ? "woff2" : fontExt === "woff" ? "woff" : "truetype";

  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {fontId && fontExt ? (
          <style
            dangerouslySetInnerHTML={{
              __html: `@font-face { font-family: 'SiteCustom'; src: url('/media/${fontId}/file') format('${fontFormat}'); font-weight: 100 900; font-style: normal; font-display: swap; } :root { --site-font: 'SiteCustom', var(--font-sans); }`,
            }}
          />
        ) : null}
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
