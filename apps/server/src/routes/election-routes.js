import { Router } from "express";
import { config } from "../config.js";
import { ensureProducer, producer } from "../lib/kafka.js";
import {
  deleteOfficerSession,
  getOfficerSession,
  loginOfficer,
  registerOfficer
} from "../services/auth-service.js";
import {
  getConstituencies,
  getDashboardData,
  getRankings,
  getConstituencyVoteRoom
} from "../services/election-service.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ ok: true });
});

router.get("/constituencies", async (_req, res, next) => {
  try {
    res.json(await getConstituencies());
  } catch (error) {
    next(error);
  }
});

router.get("/dashboard", async (_req, res, next) => {
  try {
    res.json(await getDashboardData());
  } catch (error) {
    next(error);
  }
});

router.get("/rankings/:constituencyId", async (req, res, next) => {
  try {
    res.json(await getRankings(req.params.constituencyId));
  } catch (error) {
    next(error);
  }
});

router.post("/officer/signup", async (req, res, next) => {
  try {
    const { officerName, email, password, constituencyId } = req.body;

    if (!officerName || !email || !password || !constituencyId) {
      return res.status(400).json({
        message: "officerName, email, password and constituencyId are required."
      });
    }

    const result = await registerOfficer({
      name: officerName,
      email,
      password,
      constituencyId
    });

    res.status(201).json(result);
  } catch (error) {
    res.status(409).json({ message: error.message });
  }
});

router.post("/officer/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "email and password are required."
      });
    }

    res.json(await loginOfficer({ email, password }));
  } catch (error) {
    res.status(401).json({ message: error.message });
  }
});

router.get("/officer/session", async (req, res, next) => {
  try {
    const session = await getOfficerSession(req.headers.authorization?.replace("Bearer ", ""));

    if (!session) {
      return res.status(401).json({ message: "Session not found." });
    }

    res.json(session);
  } catch (error) {
    next(error);
  }
});

router.post("/officer/logout", async (req, res, next) => {
  try {
    const sessionToken = req.headers.authorization?.replace("Bearer ", "");
    await deleteOfficerSession(sessionToken);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.post("/votes/update", async (req, res, next) => {
  try {
    const sessionToken = req.headers.authorization?.replace("Bearer ", "");
    const session = await getOfficerSession(sessionToken);

    if (!session) {
      return res.status(401).json({
        message: "Officer authentication required."
      });
    }

    const payload = {
      officerName: session.officerName,
      constituencyId: Number(session.constituencyId),
      candidateId: Number(req.body.candidateId),
      votes: Number(req.body.votes),
      updatedAt: new Date().toISOString()
    };

    if (!payload.constituencyId || !payload.candidateId || payload.votes < 1) {
      return res.status(400).json({
        message: "candidateId and positive votes are required."
      });
    }

    const constituencyRoom = await getConstituencyVoteRoom(payload.constituencyId);

    if (
      constituencyRoom &&
      constituencyRoom.has_fixed_total &&
      Number(constituencyRoom.counted_votes) + payload.votes >
        Number(constituencyRoom.total_votes_allowed)
    ) {
      return res.status(400).json({
        message: `Only ${constituencyRoom.remaining_votes} votes remain for this constituency.`
      });
    }

    await ensureProducer();
    await producer.send({
      topic: config.kafkaTopic,
      messages: [{ key: String(payload.constituencyId), value: JSON.stringify(payload) }]
    });

    res.status(202).json({
      message: "Vote update accepted and queued for processing.",
      payload,
      officer: session
    });
  } catch (error) {
    next(error);
  }
});

export default router;
