import { redirect } from 'next/navigation';

/**
 * A product's analytics are its marketing report. This route used to hold an orders, reviews and
 * stock dashboard; it now sends old links and bookmarks straight to the report.
 */
export default async function ProductDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/product-dashboard/${encodeURIComponent(id)}/marketing`);
}
