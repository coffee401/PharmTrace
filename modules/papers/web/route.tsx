import { pageMeta } from "../../../apps/web/app/lib/seo";
import { SITE } from "@aihot/site";

export const handle = { standalone: true };
export function meta() {
  return pageMeta({
    locale: "zh",
    title: "药剂学文献追踪",
    description: SITE.description,
    path: "/papers",
    noindex: true,
  });
}
export { default } from "./Explorer";
