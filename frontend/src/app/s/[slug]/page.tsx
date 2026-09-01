/**
 * Shortlink Screen Route: /s/[slug]
 *
 * Redirects or mirrors /screens/[slug] for concise social sharing URLs.
 */

import { redirect } from "next/navigation";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function ScreenShortlinkPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(`/screens/${slug}`);
}
