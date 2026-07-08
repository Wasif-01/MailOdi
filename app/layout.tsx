import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, JetBrains_Mono, Syne } from "next/font/google";
import "./globals.css";
import { PostHogProvider } from "./posthog-provider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const siteUrl = "https://mail-odi.vercel.app";
const siteTitle = "Mailodi - AI Email Chief of Staff";
const siteDescription =
  "Mailodi connects to Gmail, ranks important emails, flags risky senders, drafts replies, and keeps follow-ups from slipping through the cracks.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Mailodi",
  title: {
    default: siteTitle,
    template: "%s | Mailodi",
  },
  description: siteDescription,
  keywords: [
    "Mailodi",
    "AI email assistant",
    "Gmail productivity",
    "email priority inbox",
    "follow-up assistant",
    "AI reply drafts",
    "sender trust",
  ],
  authors: [{ name: "Mailodi" }],
  creator: "Mailodi",
  publisher: "Mailodi",
  alternates: {
    canonical: "/",
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/mailodi-icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: "/",
    siteName: "Mailodi",
    images: [
      {
        url: "/mailodi-og.png",
        width: 1200,
        height: 630,
        alt: "Mailodi AI email chief of staff",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/mailodi-og.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        className={`${inter.variable} ${syne.variable} ${jetbrainsMono.variable}`}
      >
                <body>
          <PostHogProvider>{children}</PostHogProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
