# Live Election Results Application

Monorepo containing:

- `apps/web`: React + Vite + Tailwind dashboard and polling officer console
- `apps/server`: Express API + Socket.io + Kafka producer
- `services/kafka-consumer`: Kafka worker that persists results to MongoDB and pushes live events

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Start infrastructure:

```bash
docker compose up -d
```

3. Make sure your local MongoDB server is running.

4. Create local env files from the examples:

```bash
cp apps/server/.env.example apps/server/.env
cp services/kafka-consumer/.env.example services/kafka-consumer/.env
```

5. Seed MongoDB with starter data:

```bash
node apps/server/db/seed.js
```

6. Run the apps:

```bash
npm run dev:server
npm run dev:consumer
npm run dev:web
```

## Infrastructure split

- Local machine: MongoDB
- Docker: Redis, Kafka

## Suggested env files

- `apps/server/.env`
- `services/kafka-consumer/.env`

Both should contain the same `MONGODB_URL` and `MONGODB_DB_NAME`.

Recommended local infra values:

```env
REDIS_URL=redis://127.0.0.1:6379
KAFKA_BROKERS=127.0.0.1:9092
```
