import Redis from "ioredis";
import { config } from "../config.js";

export const redis = new Redis(config.redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: null
});

redis.on("error", (error) => {
  console.error("Redis error", error.message);
});

export async function ensureRedisConnection(client = redis) {
  if (client.status !== "ready") {
    await client.connect();
  }
}
