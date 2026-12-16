import type { ServerModule } from "@aihot/backend/modules";
import { PaperQueryError } from "@aihot/contracts/papers";
import { retrieve, options } from "./api/query.ts";

export default {
  name: "papers",
  http(app) {
    app.get("/api/papers/options", async () => options);
    app.get("/api/papers", async (req, reply) => {
      reply.header("Cache-Control", "private, no-store");
      try {
        return await retrieve(req.query as Record<string, unknown>);
      } catch (error) {
        if (error instanceof PaperQueryError) return reply.code(400).send({ error: error.message });
        return reply.code(503).send({ error: "暂时无法连接文献库，请重试或切换数据源。" });
      }
    });
  },
} satisfies ServerModule;
