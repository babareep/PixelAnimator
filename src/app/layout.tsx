import type { Metadata } from "next";
import "./globals.css";
import { SITE_NAME, SITE_TAGLINE } from "@/shared/lib/apps";

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: `${SITE_NAME}: ${SITE_TAGLINE}`,
};

// 첫 화면이 그려지기 전에 저장된 테마를 적용해 깜빡임을 막습니다.
const themeInitScript = `(function(){try{var t=localStorage.getItem('hub_theme')||localStorage.getItem('pixel_drive_theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased selection:bg-violet-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
