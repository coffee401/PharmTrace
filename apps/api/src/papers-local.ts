// Personal edition: only the paper reads and the local client, no database or worker.
import Fastify from "fastify";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { initial, queryParams, type Page } from "../../../modules/papers/library.ts";
import { join, extname, resolve } from "node:path";
import papers from "@aihot/papers/server";

const root = resolve(import.meta.dirname, "../../..");
const dist = join(root, "modules/papers/dist");
const port = 4317;
const app = Fastify({ logger: false });
app.addHook("onRequest", async (req, reply) => {
  if (
    !["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host ?? "") ||
    (req.headers["sec-fetch-site"] === "cross-site" && req.headers["sec-fetch-mode"] !== "navigate")
  ) {
    return reply.code(403).send();
  }
  reply
    .header("X-Content-Type-Options", "nosniff")
    .header("Referrer-Policy", "no-referrer")
    .header(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' https://translate.googleapis.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
});
// Only the anonymous start page is cached across browser sessions. Personal queries stay in the browser.
const homeFile = join(root, ".data/home-epmc.json");
const isHome = (url: string) => url === "/api/papers?" + queryParams(initial).toString();
app.addHook("preHandler", async (req, reply) => {
  if (!isHome(req.url) || req.headers["x-pharmtrace-refresh"]) return;
  try {
    const page = JSON.parse(await readFile(homeFile, "utf8")) as Page;
    const age = Date.now() - Date.parse(page.updatedAt);
    if (
      age >= 0 &&
      age < 15 * 60000 &&
      queryParams(initial, Date.parse(page.updatedAt)).toString() === queryParams(initial).toString()
    ) {
      return reply.header("Cache-Control", "no-store").header("X-PharmTrace-Cache", "hit").send(page);
    }
  } catch {
    /* No successful default query on this installation yet. */
  }
});
app.addHook("onSend", async (req, reply, body) => {
  if (
    isHome(req.url) &&
    reply.statusCode === 200 &&
    !reply.hasHeader("X-PharmTrace-Cache") &&
    typeof body === "string"
  ) {
    const page = JSON.parse(body) as Page;
    if (page.source === "epmc" && page.papers?.length) {
      try {
        await mkdir(join(root, ".data"), { recursive: true });
        await writeFile(homeFile, body);
      } catch {
        /* A read-only installation can still search. */
      }
    }
  }
  return body;
});
papers.http(app);
app.get("/api/health", async () => ({ site: "PharmTrace", ok: true }));
const index = await readFile(join(dist, "index.html"));
for (const path of ["/", "/papers"])
  app.get(path, async (_, reply) =>
    reply.header("Cache-Control", "no-store").type("text/html; charset=utf-8").send(index),
  );
for (const name of ["logo.svg", "favicon.ico"])
  app.get("/" + name, async (_, reply) =>
    reply
      .type(name.endsWith(".svg") ? "image/svg+xml" : "image/x-icon")
      .send(await readFile(join(root, "site/brand", name))),
  );
app.get<{ Params: { file: string } }>("/assets/:file", async (req, reply) => {
  const { file } = req.params;
  if (!/^[a-zA-Z0-9_-]+\.(js|css)$/.test(file)) return reply.code(404).send();
  try {
    return reply
      .type(extname(file) === ".js" ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8")
      .send(await readFile(join(dist, "assets", file)));
  } catch {
    return reply.code(404).send();
  }
});
await app.listen({ host: "127.0.0.1", port });
console.log("PharmTrace   http://127.0.0.1:" + port + "   (Ctrl+C to stop)");
