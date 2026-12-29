import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import roleRoutes from "./routes/roles";
import projectRoutes from "./routes/projects";
import inventoryRoutes from "./routes/inventory";
import financeRoutes from "./routes/finance";
import issueRoutes from "./routes/issues";
import notificationRoutes from "./routes/notifications";

const app = express();

// Trust first proxy (Render, Vercel, Railway, etc.) for accurate rate-limiting IPs
app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

// Safe request logging (never logs bodies, avoiding password/token leaks)
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "kavdren-server" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/issues", issueRoutes);
app.use("/api/notifications", notificationRoutes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

export { app };

if (process.env.NODE_ENV !== "test") {
  app.listen(env.port, () => {
    console.log(`Kavdren server listening on http://localhost:${env.port}`);
  });
}

