import type { Metadata } from 'next';
import '@/styles/globals.css';
import '@/styles/tailwind.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Ivis Opal',
  description: 'Vehicle Inspection Management System admin UI',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
