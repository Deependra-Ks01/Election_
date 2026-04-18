import { getDb } from "../lib/mongo.js";
import { redis } from "../lib/redis.js";
import { getIo } from "../lib/socket.js";

async function getConstituencySummaryMap(db) {
  const [constituencies, groupedResults] = await Promise.all([
    db
      .collection("constituencies")
      .find({}, { projection: { _id: 0 } })
      .toArray(),
    db
      .collection("election_results")
      .aggregate([
        {
          $group: {
            _id: "$constituency_id",
            counted_votes: { $sum: "$vote_count" }
          }
        }
      ])
      .toArray()
  ]);

  const countedMap = new Map(
    groupedResults.map((item) => [item._id, Number(item.counted_votes)])
  );

  return new Map(
    constituencies.map((constituency) => {
      const countedVotes = countedMap.get(constituency.id) || 0;
      const totalVotesAllowed = Number(constituency.total_votes_allowed || countedVotes);

      return [
        constituency.id,
        {
          ...constituency,
          has_fixed_total: Boolean(constituency.total_votes_allowed),
          counted_votes: countedVotes,
          total_votes_allowed: totalVotesAllowed || countedVotes,
          remaining_votes: Math.max(totalVotesAllowed - countedVotes, 0)
        }
      ];
    })
  );
}

export async function getConstituencies() {
  const db = await getDb();
  return db
    .collection("constituencies")
    .find({}, { projection: { _id: 0 } })
    .sort({ name: 1 })
    .toArray();
}

export async function getDashboardData() {
  const db = await getDb();
  const summaryMap = await getConstituencySummaryMap(db);

  const [results, activity] = await Promise.all([
    db
      .collection("dashboard_results")
      .find({}, { projection: { _id: 0 } })
      .sort({
        constituency_name: 1,
        vote_count: -1,
        candidate_name: 1
      })
      .toArray(),
    db
      .collection("vote_activity_log")
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(10)
      .toArray()
  ]);

  const enrichedResults = results.map((result) => {
    const constituency = summaryMap.get(result.constituency_id);
    const totalVotesAllowed = Number(constituency?.total_votes_allowed || result.vote_count);
    const countedVotes = Number(constituency?.counted_votes || result.vote_count);

    return {
      ...result,
      constituency_total_votes: totalVotesAllowed,
      constituency_counted_votes: countedVotes,
      constituency_remaining_votes: Math.max(totalVotesAllowed - countedVotes, 0),
      vote_share: totalVotesAllowed
        ? Number(((Number(result.vote_count) / totalVotesAllowed) * 100).toFixed(2))
        : 0
    };
  });

  const totalPossibleVotes = [...summaryMap.values()].reduce(
    (sum, item) => sum + Number(item.total_votes_allowed || 0),
    0
  );
  const totalCountedVotes = [...summaryMap.values()].reduce(
    (sum, item) => sum + Number(item.counted_votes || 0),
    0
  );
  const io = getIo();
  const connectedViewers = io?.engine?.clientsCount || 0;

  return {
    results: enrichedResults,
    activity,
    stats: {
      connectedViewers,
      totalConstituencies: summaryMap.size,
      totalCountedVotes,
      totalPossibleVotes,
      turnoutPercentage: totalPossibleVotes
        ? Number(((totalCountedVotes / totalPossibleVotes) * 100).toFixed(2))
        : 0
    }
  };
}

export async function getConstituencyVoteRoom(constituencyId) {
  const db = await getDb();
  const summaryMap = await getConstituencySummaryMap(db);
  return summaryMap.get(Number(constituencyId)) || null;
}

export async function getRankings(constituencyId) {
  const key = `constituency:${constituencyId}`;
  const rankings = await redis.zrevrange(key, 0, -1, "WITHSCORES");

  if (!rankings.length) {
    const db = await getDb();
    const rows = await db
      .collection("election_results")
      .find(
        { constituency_id: Number(constituencyId) },
        { projection: { _id: 0, candidate_id: 1, vote_count: 1 } }
      )
      .sort({ vote_count: -1 })
      .toArray();

    if (rows.length) {
      const pipeline = redis.pipeline();
      rows.forEach((row) => {
        pipeline.zadd(key, Number(row.vote_count), String(row.candidate_id));
      });
      await pipeline.exec();
    }

    return rows.map((row) => ({
      candidateId: Number(row.candidate_id),
      voteCount: Number(row.vote_count)
    }));
  }

  const response = [];
  for (let index = 0; index < rankings.length; index += 2) {
    response.push({
      candidateId: Number(rankings[index]),
      voteCount: Number(rankings[index + 1])
    });
  }

  return response;
}
