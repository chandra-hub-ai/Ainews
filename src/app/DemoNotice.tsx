import { connection } from "next/server";
import { demoAllowed } from "@/lib/demo";
import { demoInstalled } from "@/lib/demo";
export default async function DemoNotice() {
  if (demoAllowed()) await connection();
  if (!(await demoInstalled())) return null;
  return (
    <aside className="demo-notice" aria-label="Local demonstration data">
      <strong>LOCAL DEMO — fictional review data</strong>
      <span>
        Examples marked demo are fictional: their announcements, products, dates
        and prices are not real-world evidence or offers. Public reading needs
        no account.
      </span>
    </aside>
  );
}
