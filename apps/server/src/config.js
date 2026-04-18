import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  mongodbUrl: process.env.MONGODB_URL || "mongodb://127.0.0.1:27017",
  mongodbDbName: process.env.MONGODB_DB_NAME || "elections",
  redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  kafkaBrokers: (process.env.KAFKA_BROKERS || "127.0.0.1:9092").split(","),
  kafkaClientId: process.env.KAFKA_CLIENT_ID || "election-server",
  kafkaTopic: process.env.KAFKA_TOPIC || "vote-updates",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173"
};
