import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelDrive — PNG 도트 보관함 & 자동 분할 애니메이션 갤러리",
  description:
    "PNG 도트 이미지를 드래그 앤 드롭으로 바로 보관하세요. 정사각형(n×n)은 그대로, 64×256 같은 시트는 자동으로 4장 애니메이션으로 잘라 재생합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning>
      <body className="antialiased selection:bg-violet-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
