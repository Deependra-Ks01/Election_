import { MongoClient } from "mongodb";
import { config } from "../config.js";

const client = new MongoClient(config.mongodbUrl);

let database = null;

export async function getDb() {
  if (!database) {
    await client.connect();
    database = client.db(config.mongodbDbName);
  }

  return database;
}
