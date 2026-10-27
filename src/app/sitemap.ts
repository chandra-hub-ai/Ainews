export const dynamic = "force-dynamic";
import { indexingEnabled } from "@/lib/seo";
import { publicSitemapEntries } from "@/lib/discovery";
export default async function sitemap() {
  return indexingEnabled() ? publicSitemapEntries() : [];
}
