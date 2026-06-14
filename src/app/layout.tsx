import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { WheelhouseProvider } from "@/lib/store";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Wheelhouse — options wheel tracker",
  description:
    "A local-first tracker for the options wheel strategy. Track cash-secured puts and covered calls, link full wheel cycles, see annualized return on capital, premium income, and assignment risk. Your data never leaves your browser.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <WheelhouseProvider>{children}</WheelhouseProvider>
      </body>
    </html>
  );
}
