import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { CompanyTransactionBusyError, withCompany } from "../../lib/with-company.js";

export interface ItemsRouterDeps {
  /** Restricted stockroom_app client; row-level security limits reads to the caller's company. */
  prisma: PrismaClient | null;
  /** JWT middleware that sets `res.locals.auth`. Without it the routes fail closed. */
  authenticate?: RequestHandler;
}

export interface ItemSummary {
  id: string;
  code: string;
  name: string;
  category: string;
  brand: string;
  sizeGrade: string | null;
  baseUnit: string;
  active: boolean;
}

const ListItemsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

function companyOf(res: Response): string | undefined {
  return (res.locals as { auth?: { companyId?: string } }).auth?.companyId;
}

/** Read-only item master for the web app: GET /api/v1/items?search=&limit=&offset= */
export function createItemsRouter(deps: ItemsRouterDeps): Router {
  const router = Router();

  router.get("/items", (req, res, next) => {
    if (!deps.authenticate || !deps.prisma) {
      res.status(503).json({ error: "authentication_not_configured" });
      return;
    }
    const prisma = deps.prisma;
    const authenticate = deps.authenticate;
    Promise.resolve(authenticate(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      const companyId = companyOf(res);
      if (!companyId) {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      const parsed = ListItemsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({ error: "invalid_query", message: parsed.error.issues[0]?.message ?? "Invalid query" });
        return;
      }
      const { search, limit, offset } = parsed.data;
      const where = {
        companyId,
        ...(search
          ? {
              OR: [
                { code: { contains: search, mode: "insensitive" as const } },
                { name: { contains: search, mode: "insensitive" as const } },
              ],
            }
          : {}),
      };
      withCompany(prisma, companyId, async (tx) => {
        // One query at a time: an interactive transaction uses a single connection.
        const rows = await tx.item.findMany({
            where,
            orderBy: [{ code: "asc" }],
            take: limit,
            skip: offset,
            select: {
              id: true,
              code: true,
              name: true,
              sizeGrade: true,
              baseUnit: true,
              active: true,
              category: { select: { name: true } },
              brand: { select: { name: true } },
            },
          });
        const total = await tx.item.count({ where });
        return { rows, total };
      })
        .then(({ rows, total }) => {
          const items: ItemSummary[] = rows.map((r) => ({
            id: r.id,
            code: r.code,
            name: r.name,
            category: r.category.name,
            brand: r.brand.name,
            sizeGrade: r.sizeGrade,
            baseUnit: r.baseUnit,
            active: r.active,
          }));
          res.json({ items, total, limit, offset });
        })
        .catch((e: unknown) => {
          if (e instanceof CompanyTransactionBusyError) {
            res.status(503).json({ error: "service_unavailable" });
            return;
          }
          console.error(`[items] unexpected failure (${e instanceof Error ? e.name : "UnknownError"})`);
          res.status(500).json({ error: "internal_error" });
        });
    })).catch(next);
  });

  return router;
}
