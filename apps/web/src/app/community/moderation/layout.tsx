import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Community Moderation",
  alternates: { canonical: "/community/moderation" },
};

export default function CommunityModerationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
