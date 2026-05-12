import type { Metadata } from 'next';
import './globals.css';
import ClientProviders from '@/components/ClientProviders';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Outfit, Prompt } from 'next/font/google';
import { absoluteUrl, getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo';

const prompt = Prompt({
  subsets: ['thai', 'latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-prompt',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '600', '700', '800'],
  variable: '--font-outfit',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} | ร้านขายด้วงและอุปกรณ์คุณภาพ`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: absoluteUrl('/'),
  },
  keywords: [
    'ร้านขายด้วง',
    'ด้วงกว่าง',
    'ด้วงคีม',
    'ตัวอ่อนด้วง',
    'อุปกรณ์เลี้ยงด้วง',
    'Siwabeetle',
  ],
  openGraph: {
    type: 'website',
    locale: 'th_TH',
    url: absoluteUrl('/'),
    siteName: SITE_NAME,
    title: `${SITE_NAME} | ร้านขายด้วงและอุปกรณ์คุณภาพ`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: absoluteUrl('/beetle_avatar.png'),
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} | ร้านขายด้วงและอุปกรณ์คุณภาพ`,
    description: SITE_DESCRIPTION,
    images: [absoluteUrl('/beetle_avatar.png')],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.ico',
  },
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absoluteUrl('/'),
    description: SITE_DESCRIPTION,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${absoluteUrl('/')}?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <html lang="th">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${prompt.variable} ${outfit.variable}`}>
        <ClientProviders>
          {children}
        </ClientProviders>
        {process.env.NODE_ENV === 'production' ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}
