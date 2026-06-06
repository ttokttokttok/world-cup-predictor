import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "World Cup 2026 Predictor",
  description:
    "An AI match predictor for the 2026 World Cup — live signal scraped with Apify (Google Search, Google Trends, X).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
