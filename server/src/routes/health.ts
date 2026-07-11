import type { Request, Response } from "express";

export function healthRoute(_request: Request, response: Response) {
  response.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
