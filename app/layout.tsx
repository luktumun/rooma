import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "Rooma — Find a place that feels like yours",
  description: "Find thoughtful flats and rooms for rent in your favorite neighborhoods.",
  icons: {
    icon: "/rooma-logo.png",
    apple: "/rooma-logo.png"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
