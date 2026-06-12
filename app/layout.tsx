import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LABORCLIN · CRM Comercial",
  description: "CRM comercial de visitação médica — LABORCLIN",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
