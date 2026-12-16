import { defineModule } from "@aihot/contracts/modules";

export default defineModule({
  name: "papers",
  pages: [{ path: "papers", file: "web/route.tsx", id: "paper-explorer" }],
  apiPaths: [/^\/api\/papers(?:\/options)?$/],
});
