import { Router, type RequestHandler } from "express";
import type { AuthContext } from "../ledger/types.js";
import { createCountController, type CountService } from "./controller.js";

export interface CountsRouterDeps {
  service: CountService;
  /**
   * JWT middleware that verifies the caller and sets `res.locals.auth: AuthContext`.
   * When omitted, the count routes fail closed instead of running unauthenticated.
   */
  authenticate?: RequestHandler;
}

export function createCountsRouter(deps: CountsRouterDeps): Router {
  const router = Router();
  const controller = createCountController(deps.service);

  const requireAuth: RequestHandler = (req, res, next) => {
    if (!deps.authenticate) {
      res.status(501).json({ error: "authentication_not_configured" });
      return;
    }
    Promise.resolve(
      deps.authenticate(req, res, (err?: unknown) => {
        if (err) {
          next(err);
          return;
        }
        const auth = (res.locals as { auth?: AuthContext }).auth;
        if (!auth?.companyId || !auth.userId || !auth.role) {
          res.status(401).json({ error: "unauthorized" });
          return;
        }
        next();
      }),
    ).catch(next);
  };

  // Only the counts paths need a token, so an unknown /api path still answers 404.
  router.use("/counts", requireAuth);

  router.post("/counts", controller.createCount);
  router.get("/counts", controller.listCounts);
  router.get("/counts/:countId", controller.getCount);
  router.post("/counts/:countId/lines", controller.addLines);
  router.post("/counts/:countId/submit", controller.submitCount);
  router.post("/counts/:countId/approve", controller.approveCount);
  router.post("/counts/:countId/reject", controller.rejectCount);
  router.post("/counts/:countId/post", controller.postCount);

  return router;
}