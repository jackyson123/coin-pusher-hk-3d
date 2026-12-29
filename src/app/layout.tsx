import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "旺角推銀機王 3D · Coin Pusher HK 3D",
  description:
    "港式霓虹機舖 3D 物理推銀機街機遊戲：瞄準移動 Fever 光圈投幣、推郁成山港幣同 6 款香港獎品（菠蘿油、魚蛋串、紅白藍膠袋、凍奶茶、招財貓、霓虹小巴牌），儲滿 Fever 觸發 20 金幣雨＋側牆升起＋雙倍分數！A neon Mong Kok arcade 3D coin pusher built with Next.js, Three.js, cannon-es physics and Web Audio.",
  applicationName: "旺角推銀機王 3D",
  metadataBase: new URL("https://coin-pusher-hk-3d.vercel.app"),
  authors: [{ name: "Jacky", url: "https://github.com/jackyson123" }],
  keywords: [
    "旺角",
    "推銀機",
    "推幣機",
    "coin pusher",
    "Mong Kok",
    "香港",
    "Hong Kong",
    "機舖",
    "霓虹",
    "neon arcade",
    "3D game",
    "Three.js",
    "cannon-es",
    "Next.js",
    "Web Audio",
    "街機",
    "arcade",
    "網頁遊戲",
  ],
  openGraph: {
    title: "旺角推銀機王 3D · Coin Pusher HK 3D",
    description: "霓虹機舖 3D 物理推銀機：投幣、推銀、集齊 6 款香港獎品，Fever 金幣雨大爆發！",
    type: "website",
    locale: "zh_HK",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "旺角推銀機王 3D · Coin Pusher HK 3D",
    description: "霓虹機舖 3D 物理推銀機：投幣、推銀、集齊 6 款香港獎品，Fever 金幣雨大爆發！",
    images: ["/og.png"],
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#07030f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-HK">
      <body>{children}</body>
    </html>
  );
}
