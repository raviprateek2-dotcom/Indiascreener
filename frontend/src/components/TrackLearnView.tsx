"use client";

/**
 * Fires a learn_view analytics event on mount. Placed as a child of the
 * server-rendered article page so we don't need to convert the whole page
 * to a client component just for one tracking call.
 */

import { useEffect } from "react";

import { trackLearnView } from "@/lib/analytics";

export function TrackLearnView({ slug }: { slug: string }) {
  useEffect(() => {
    trackLearnView(slug);
  }, [slug]);

  return null;
}
