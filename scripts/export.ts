import { DatabaseSync } from "node:sqlite";
import { populate } from "./database.ts";

const db = new DatabaseSync("dist/data/countries.sqlite");
try {
  populate(db);
  if (db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok")
    throw new Error("Invalid SQLite export");
  console.log("SQLite database built at dist/data/countries.sqlite");
} finally {
  db.close();
}
