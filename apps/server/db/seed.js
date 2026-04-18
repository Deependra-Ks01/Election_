import { MongoClient } from "mongodb";

const mongoUrl = process.env.MONGODB_URL || "mongodb://127.0.0.1:27017";
const dbName = process.env.MONGODB_DB_NAME || "elections";

const constituencies = [
  { id: 1, name: "Central City", total_votes_allowed: 5000, region: "Urban Core" },
  { id: 2, name: "North Valley", total_votes_allowed: 4200, region: "Highland Belt" },
  { id: 3, name: "Coastal Plains", total_votes_allowed: 5600, region: "Coastal Belt" }
];

const parties = [
  { id: 1, name: "Unity Party", logo_url: "https://placehold.co/48x48?text=UP" },
  { id: 2, name: "People's Front", logo_url: "https://placehold.co/48x48?text=PF" },
  { id: 3, name: "National Reform", logo_url: "https://placehold.co/48x48?text=NR" }
];

const candidates = [
  { id: 1, name: "Aarav Singh", party_id: 1, constituency_id: 1 },
  { id: 2, name: "Meera Das", party_id: 2, constituency_id: 1 },
  { id: 3, name: "Rohan Iyer", party_id: 3, constituency_id: 1 },
  { id: 4, name: "Isha Kapoor", party_id: 1, constituency_id: 2 },
  { id: 5, name: "Kabir Nair", party_id: 2, constituency_id: 2 },
  { id: 6, name: "Naina Shah", party_id: 3, constituency_id: 2 },
  { id: 7, name: "Vihaan Patel", party_id: 1, constituency_id: 3 },
  { id: 8, name: "Anaya Rao", party_id: 2, constituency_id: 3 },
  { id: 9, name: "Dev Malhotra", party_id: 3, constituency_id: 3 }
];

const electionResults = [
  { candidate_id: 1, constituency_id: 1, vote_count: 1200 },
  { candidate_id: 2, constituency_id: 1, vote_count: 1130 },
  { candidate_id: 3, constituency_id: 1, vote_count: 840 },
  { candidate_id: 4, constituency_id: 2, vote_count: 980 },
  { candidate_id: 5, constituency_id: 2, vote_count: 1015 },
  { candidate_id: 6, constituency_id: 2, vote_count: 900 },
  { candidate_id: 7, constituency_id: 3, vote_count: 1420 },
  { candidate_id: 8, constituency_id: 3, vote_count: 1370 },
  { candidate_id: 9, constituency_id: 3, vote_count: 1115 }
].map((item) => ({ ...item, last_updated: new Date().toISOString() }));

async function seed() {
  const client = new MongoClient(mongoUrl);
  await client.connect();

  const db = client.db(dbName);

  await Promise.all([
    db.collection("constituencies").deleteMany({}),
    db.collection("parties").deleteMany({}),
    db.collection("candidates").deleteMany({}),
    db.collection("officers").deleteMany({}),
    db.collection("election_results").deleteMany({}),
    db.collection("dashboard_results").deleteMany({}),
    db.collection("vote_activity_log").deleteMany({})
  ]);

  await db.collection("constituencies").insertMany(constituencies);
  await db.collection("parties").insertMany(parties);
  await db.collection("candidates").insertMany(candidates);
  await db.collection("election_results").insertMany(electionResults);

  const partyMap = new Map(parties.map((party) => [party.id, party]));
  const constituencyMap = new Map(constituencies.map((item) => [item.id, item]));
  const candidateMap = new Map(candidates.map((item) => [item.id, item]));

  const dashboardResults = electionResults.map((result) => {
    const candidate = candidateMap.get(result.candidate_id);
    const party = partyMap.get(candidate.party_id);
    const constituency = constituencyMap.get(result.constituency_id);

    return {
      constituency_id: result.constituency_id,
      constituency_name: constituency.name,
      constituency_region: constituency.region,
      candidate_id: result.candidate_id,
      candidate_name: candidate.name,
      party_id: party.id,
      party_name: party.name,
      logo_url: party.logo_url,
      vote_count: result.vote_count,
      last_updated: result.last_updated,
      constituency_total_votes: constituency.total_votes_allowed
    };
  });

  await db.collection("dashboard_results").insertMany(dashboardResults);
  await db.collection("constituencies").createIndex({ id: 1 }, { unique: true });
  await db.collection("parties").createIndex({ id: 1 }, { unique: true });
  await db.collection("candidates").createIndex({ id: 1 }, { unique: true });
  await db.collection("officers").createIndex({ id: 1 }, { unique: true });
  await db.collection("officers").createIndex({ email: 1 }, { unique: true });
  await db.collection("election_results").createIndex(
    { candidate_id: 1, constituency_id: 1 },
    { unique: true }
  );
  await db.collection("dashboard_results").createIndex(
    { candidate_id: 1, constituency_id: 1 },
    { unique: true }
  );

  console.log(`Seeded MongoDB database "${dbName}"`);
  await client.close();
}

seed().catch((error) => {
  console.error("Failed to seed MongoDB", error);
  process.exit(1);
});
