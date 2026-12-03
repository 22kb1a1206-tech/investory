"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {children}
        <Toaster
          richColors
          closeButton
          position="top-right"
          duration={4500}
          toastOptions={{
            className: "font-sans text-sm shadow-lg",
          }}
        />
      </ThemeProvider>
    </SessionProvider>
  );
}
