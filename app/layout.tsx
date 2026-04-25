import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Halal Stock Screener",
  description: "Multi-framework halal screening with AI explanations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

