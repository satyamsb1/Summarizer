import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { healthRoute } from "./routes/health.js";
import { summarizeRoute } from "./routes/summarize.js";
import { listSummariesRoute } from "./routes/summaries.js";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { errorHandler } from "./middleware/errorHandler.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

app.get("/api/health", healthRoute);
app.post("/api/summarize", authMiddleware, summarizeRoute);
app.get("/api/summaries", authMiddleware, listSummariesRoute);

app.use((_request, response) => {
  response.status(404).json({ error: "Not found" });
});

app.use(errorHandler);

app.listen(port, () => {
  console.log(`MeetNotes API listening on port ${port}`);
});
