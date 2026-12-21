import type { Metadata, Viewport } from 'next';
import { Anton, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { SITE_META } from '@/content/site-data';

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-anton',
});

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_META.url),
  title: {
    default: 'Seven Truth : studio média, label et solutions digitales à Thiès',
    template: '%s : Seven Truth, Thiès',
  },
  description:
    'Label musical, studio de tournage et pôle tech Seven Truth Digital à Thiès. Audio, vidéo, sites web, applications mobiles, automatisation et IA locale.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'fr_SN',
    url: SITE_META.url,
    siteName: 'Seven Truth',
    title: 'Seven Truth : studio média, label et solutions digitales à Thiès',
    description:
      'Studio son, plateau vidéo, création de contenu, location matériel et pôle tech Seven Truth Digital (web, mobile, automatisation, IA locale).',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Seven Truth : studio média, label et solutions digitales à Thiès',
    description:
      'Studio et label à Thiès, Sénégal. Tournage, montage, podcast, infographie et location de matériel.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const localBusinessJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE_META.name,
    description:
      'Label musical et studio média à Thiès, Sénégal : tournage et photo, montage, création de contenu, infographie et location de matériel.',
    url: SITE_META.url,
    email: SITE_META.email,
    currenciesAccepted: 'XOF',
    paymentAccepted: 'Wave, Orange Money, Espèces',
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE_META.addressDisplay,
      addressLocality: 'Thiès',
      addressRegion: 'Thiès',
      addressCountry: 'SN',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ],
        opens: '10:00',
        closes: '19:00',
      },
    ],
  };

  return (
    <html
      lang="fr"
      className={`${anton.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessJsonLd),
          }}
        />
        {children}
      </body>
    </html>
  );
}
