import type { Metadata, Viewport } from "next";
import "./globals.css";
import { HouseholdProvider } from "@/components/household-provider";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Hearth — Household & Family Manager",
  description:
    "A warm, centralized home hub for family calendars, chores & routines, groceries, shopping lists, meal planning, and household reference.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF7F2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans">
        <HouseholdProvider>
          <AppShell>{children}</AppShell>
        </HouseholdProvider>
      </body>
    </html>
  );
}
