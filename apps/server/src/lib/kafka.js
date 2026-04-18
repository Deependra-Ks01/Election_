import { Kafka } from "kafkajs";
import { config } from "../config.js";

const kafka = new Kafka({
  clientId: config.kafkaClientId,
  brokers: config.kafkaBrokers
});

export const producer = kafka.producer();

let producerReady = false;

export async function ensureProducer() {
  if (!producerReady) {
    await producer.connect();
    producerReady = true;
  }
}

export async function ensureProducerWithRetry() {
  let lastError;

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    try {
      await ensureProducer();
      return;
    } catch (error) {
      lastError = error;
      console.error(`Kafka producer connection attempt ${attempt} failed`, error.message);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  throw lastError;
}
