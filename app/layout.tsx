import type { Metadata, Viewport } from "next";
import { Fredoka, Pacifico } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const pacifico = Pacifico({
  subsets: ["latin"],
  variable: "--font-pacifico",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cone-ar, Ice Cream Truck Sonar",
  description: "Listen for the truck. Crowdsourced ice cream truck sonar.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cone-ar",
  },
};

export const viewport: Viewport = {
  themeColor: "#08233F",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fredoka.variable} ${pacifico.variable}`}>
      <body className="bg-abyss text-frost antialiased">{children}</body>
    </html>
  );
}
