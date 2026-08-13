"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function RouteAnnouncer() {
  const pathname = usePathname();
  const [routeAnnouncement, setRouteAnnouncement] = useState("");

  useEffect(() => {
    // Wait for the document title to update after navigation
    const timeout = setTimeout(() => {
      setRouteAnnouncement(`Navigated to ${document.title}`);
    }, 500);

    return () => clearTimeout(timeout);
  }, [pathname]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
      role="status"
    >
      {routeAnnouncement}
    </div>
  );
}
