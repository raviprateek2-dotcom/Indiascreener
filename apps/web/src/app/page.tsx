import type { Metadata } from "next";
import { StructuredData } from "@/components/StructuredData";
import HomeClient from "./HomeClient";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <StructuredData path="/" name="Indiscreener" kind="WebSite" />
      <HomeClient />
    </>
  );
}
