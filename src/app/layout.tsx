import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Serif } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import SidebarShell from './components/SidebarShell';
import { Providers } from './components/Providers';
import { cn } from "@/lib/utils";

const notoSerif = Noto_Serif({subsets:['latin'],variable:'--font-serif'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://admin.saltmedia.ug";
const siteTitle = "Salt Media Management Platform";
const siteDescription =
  "Salt Media's editorial desk for stories, pitches, audits, reporters and payouts.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteTitle,
    template: "%s | Salt Media",
  },
  description: siteDescription,
  applicationName: siteTitle,
  icons: {
    icon: [{ url: "/salt-media-icon.png", type: "image/png", sizes: "512x512" }],
    shortcut: "/salt-media-icon.png",
    apple: [{ url: "/salt-media-apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "en_UG",
    url: siteUrl,
    siteName: "Salt Media",
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: "/salt-media-og.png",
        width: 1200,
        height: 630,
        alt: "Salt Media Management Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/salt-media-og.png"],
  },
  manifest: "/site.webmanifest",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const role = await getRoleFromCookie();

  return (
    <html lang="en" className={cn("dark font-serif", notoSerif.variable)}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex h-screen overflow-hidden bg-black`}
        style={{
          backgroundImage: "url('/Dolmites.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }}
      >
        <div className="absolute inset-0 bg-black/40 pointer-events-none" />
        <Providers>
          <SidebarShell role={role}>{children}</SidebarShell>
        </Providers>
      </body>
    </html>
  );
}

async function getRoleFromCookie(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('firebaseToken')?.value;
    if (!token) return null;
    const payload = token.split('.')[1];
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof decoded?.exp === 'number' && decoded.exp * 1000 <= Date.now()) {
      return null;
    }
    return (decoded?.role as string) ?? null;
  } catch {
    return null;
  }
}
