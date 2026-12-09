import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelDrive — 도트 스프라이트 보관함 & 자동재생 갤러리",
  description:
    "도트 이미지를 구글 드라이브처럼 자유롭게 올리고 관리하세요. 64×256 등 여러 프레임이 합쳐진 시트는 올릴 때 자동으로 감지해 쪼개어 재생합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased selection:bg-violet-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
