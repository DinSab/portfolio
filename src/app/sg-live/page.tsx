import type { Metadata } from 'next';
import Showcase from './Showcase';

export const metadata: Metadata = {
  title: 'SG-Live · St. Gallen in Miniatur — Din Sabic',
  description:
    'Entdecke die St. Galler Innenstadt und begleite Busse und Züge mit aktuellen Fahrplandaten in einer interaktiven Miniatur von Din Sabic.',
  alternates: { canonical: 'https://www.din-sabic.ch/sg-live' },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; season?: string }>;
}) {
  const params = await searchParams;
  return <Showcase de={params.lang !== 'en'} initial={params.season} />;
}
