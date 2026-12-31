import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
export const metadata: Metadata = { title: "PARLAY FINANCE", description: "Personal financial management terminal" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="id"><body>{children}<Toaster theme="dark" position="top-right" /></body></html>; }
