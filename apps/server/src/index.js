import cors from "cors";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import { config } from "./config.js";
import router from "./routes/election-routes.js";
import { ensureRedisConnection, redis } from "./lib/redis.js";
import { setIo } from "./lib/socket.js";
import { ensureProducerWithRetry } from "./lib/kafka.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: config.frontendUrl,
    credentials: true
  }
});

setIo(io);

app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true
  })
);
app.use(express.json());
app.use("/api", router);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    message: "Unexpected server error",
    error: error.message
  });
});

io.on("connection", (socket) => {
  io.emit("presence:update", {
    connectedViewers: io.engine.clientsCount
  });

  socket.emit("live:status", {
    connected: true,
    timestamp: new Date().toISOString()
  });

  socket.on("disconnect", () => {
    io.emit("presence:update", {
      connectedViewers: io.engine.clientsCount
    });
  });
});

async function start() {
  await ensureProducerWithRetry();
  await ensureRedisConnection();

  const subscriber = redis.duplicate();
  subscriber.on("error", (error) => {
    console.error("Redis subscriber error", error.message);
  });
  await ensureRedisConnection(subscriber);
  await subscriber.subscribe("election-live-updates");

  subscriber.on("message", (_channel, message) => {
    const event = JSON.parse(message);
    io.emit("results:update", event);
    io.emit("activity:update", event.activity);
    io.emit("presence:update", {
      connectedViewers: io.engine.clientsCount
    });
    io.emit("live:status", {
      connected: true,
      timestamp: new Date().toISOString()
    });
  });

  server.listen(config.port, () => {
    console.log(`Server listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
