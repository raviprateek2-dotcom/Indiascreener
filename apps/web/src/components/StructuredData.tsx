import { pageStructuredData, safeStructuredData } from "@/lib/siteMetadata";

export function StructuredData({
  path,
  name,
  kind,
}: {
  path: string;
  name: string;
  kind?: "WebSite" | "WebPage" | "CollectionPage";
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: safeStructuredData(pageStructuredData(path, name, kind)),
      }}
    />
  );
}
