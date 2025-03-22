import "@/app/globals.css";
import type { Metadata } from "next";
import { Raleway } from "next/font/google";
import "./layout.css";

const raleway = Raleway({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "oqu garden",
  description: "oqu garden",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={raleway.className}>
      <body className="text-base text-slate-700">{children}</body>
    </html>
  );
}
