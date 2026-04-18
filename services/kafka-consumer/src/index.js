import { Kafka } from "kafkajs";
import Redis from "ioredis";
import { MongoClient } from "mongodb";
import { config } from "./config.js";

const redis = new Redis(config.redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: null
});
const mongo = new MongoClient(config.mongodbUrl);

const kafka = new Kafka({
  clientId: config.kafkaClientId,
  brokers: config.kafkaBrokers
});

const consumer = kafka.consumer({ groupId: config.kafkaGroupId });

let database = null;

redis.on("error", (error) => {
  console.error("Redis error", error.message);
});

async function getDb() {
  if (!database) {
    await mongo.connect();
    database = mongo.db(config.mongodbDbName);
  }

  return database;
}

async function ensureRedisConnection() {
  if (redis.status !== "ready") {
    await redis.connect();
  }
}

async function processVoteUpdate(rawMessage) {
  const payload = JSON.parse(rawMessage);
  const db = await getDb();

  const candidate = await db.collection("candidates").findOne(
    {
      id: payload.candidateId,
      constituency_id: payload.constituencyId
    },
    { projection: { _id: 0 } }
  );

  if (!candidate) {
    throw new Error("Candidate does not belong to the specified constituency");
  }

  const [party, constituency] = await Promise.all([
    db.collection("parties").findOne(
      { id: candidate.party_id },
      { projection: { _id: 0, id: 1, name: 1, logo_url: 1 } }
    ),
    db.collection("constituencies").findOne(
      { id: payload.constituencyId },
      { projection: { _id: 0, id: 1, name: 1 } }
    )
  ]);

  const totalVotesAllowed = Number(constituency.total_votes_allowed || 0);
  const existingConstituencyVotes = await db
    .collection("election_results")
    .aggregate([
      { $match: { constituency_id: payload.constituencyId } },
      { $group: { _id: "$constituency_id", counted_votes: { $sum: "$vote_count" } } }
    ])
    .toArray();

  const countedVotes = Number(existingConstituencyVotes[0]?.counted_votes || 0);

  if (totalVotesAllowed > 0 && countedVotes + payload.votes > totalVotesAllowed) {
    throw new Error(
      `Vote update exceeds fixed constituency total. Remaining votes: ${Math.max(
        totalVotesAllowed - countedVotes,
        0
      )}`
    );
  }

  const now = new Date().toISOString();

  const updateResult = await db.collection("election_results").findOneAndUpdate(
    {
      candidate_id: payload.candidateId,
      constituency_id: payload.constituencyId
    },
    {
      $setOnInsert: {
        candidate_id: payload.candidateId,
        constituency_id: payload.constituencyId
      },
      $inc: { vote_count: payload.votes },
      $set: { last_updated: now }
    },
    {
      upsert: true,
      returnDocument: "after"
    }
  );

  const persisted = updateResult.value ?? updateResult;
  const totalVotes = Number(persisted.vote_count);
  const lastUpdated = persisted.last_updated;

  await Promise.all([
    db.collection("vote_activity_log").insertOne({
      officer_name: payload.officerName,
      constituency_id: payload.constituencyId,
      constituency_name: constituency.name,
      candidate_id: payload.candidateId,
      candidate_name: candidate.name,
      party_name: party.name,
      vote_delta: payload.votes,
      created_at: now
    }),
    db.collection("dashboard_results").updateOne(
      {
        candidate_id: payload.candidateId,
        constituency_id: payload.constituencyId
      },
      {
        $set: {
          constituency_id: payload.constituencyId,
          constituency_name: constituency.name,
          candidate_id: payload.candidateId,
          candidate_name: candidate.name,
          party_id: party.id,
          party_name: party.name,
          logo_url: party.logo_url,
          vote_count: totalVotes,
          last_updated: lastUpdated,
          constituency_total_votes: totalVotesAllowed,
          constituency_counted_votes: countedVotes + payload.votes,
          constituency_remaining_votes: Math.max(
            totalVotesAllowed - (countedVotes + payload.votes),
            0
          ),
          vote_share: totalVotesAllowed
            ? Number((((totalVotes || 0) / totalVotesAllowed) * 100).toFixed(2))
            : 0
        }
      },
      { upsert: true }
    )
  ]);

  await redis.zincrby(
    `constituency:${payload.constituencyId}`,
    payload.votes,
    String(payload.candidateId)
  );

  const event = {
    constituencyId: payload.constituencyId,
    candidateId: payload.candidateId,
    totalVotes,
    lastUpdated,
    officerName: payload.officerName,
    constituencyTotalVotes: totalVotesAllowed,
    constituencyCountedVotes: countedVotes + payload.votes,
    constituencyRemainingVotes: Math.max(
      totalVotesAllowed - (countedVotes + payload.votes),
      0
    ),
    activity: {
      message: `${payload.officerName} just updated ${constituency.name}`,
      officerName: payload.officerName,
      constituencyName: constituency.name,
      candidateName: candidate.name,
      partyName: party.name,
      votes: payload.votes,
      createdAt: now
    }
  };

  await redis.publish("election-live-updates", JSON.stringify(event));
  console.log("Processed vote update", event);
}

async function start() {
  let lastError;

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    try {
      await ensureRedisConnection();
      await consumer.connect();
      await consumer.subscribe({ topic: config.kafkaTopic, fromBeginning: false });

      await consumer.run({
        eachMessage: async ({ message }) => {
          if (!message.value) {
            return;
          }

          await processVoteUpdate(message.value.toString());
        }
      });

      console.log("Kafka consumer is running");
      return;
    } catch (error) {
      lastError = error;
      console.error(`Kafka consumer startup attempt ${attempt} failed`, error.message);
      try {
        await consumer.disconnect();
      } catch {
        // ignore disconnect failures during retries
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }

  throw lastError;
}

start().catch((error) => {
  console.error("Kafka consumer failed", error);
  process.exit(1);
});
