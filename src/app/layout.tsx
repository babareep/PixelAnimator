import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelAnimator — 도트 캐릭터 & 스프라이트 애니메이션 스튜디오",
  description:
    "드래그 앤 드롭으로 64×256 스프라이트 시트를 자동 4프레임으로 변환하고, 도트 캐릭터를 그려 클라우드에 저장·공유하세요.",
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
