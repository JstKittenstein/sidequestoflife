import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "./globals.css";
import "./island.css";
import { Toaster } from "sonner";
export const metadata: Metadata = { title: "sidequestoflife", description: "Personal financial management workspace" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="id"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400..700&display=swap" /></head><body>{children}<Toaster theme="light" position="top-center" /></body></html>; }
