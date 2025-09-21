// tests/integration/two_sided.int.test.ts
import request from "supertest";
import app from "../../src/app"; // adjust to how you export your express app
import { connectTestDb, clearTestDb } from "../helper/db"; // adapt to your helpers

describe("Two-sided visibility", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await clearTestDb();
  });

  test("A drops note, both see it; only B can reply; sender read-only", async () => {
    // register A
    await request(app).post("/api/auth/register").send({ email: "a@test.com", password: "pass123" });
    const loginA = await request(app).post("/api/auth/login").send({ email: "a@test.com", password: "pass123" });
    const tokenA = loginA.body.token;

    // register B
    await request(app).post("/api/auth/register").send({ email: "b@test.com", password: "pass123" });
    const loginB = await request(app).post("/api/auth/login").send({ email: "b@test.com", password: "pass123" });
    const tokenB = loginB.body.token;

    // A drops note
    const drop = await request(app).post("/api/notes/drop").set("Authorization", `Bearer ${tokenA}`).send({ content: "hello from A" });
    expect(drop.status).toBe(201);
    const noteId = drop.body.noteId;

    // inbox A (sent)
    const inboxA = await request(app).get("/api/notes/inbox").set("Authorization", `Bearer ${tokenA}`);
    expect(inboxA.status).toBe(200);
    expect(Array.isArray(inboxA.body.notes)).toBe(true);
    const aNote = inboxA.body.notes.find((n: any) => n.id === noteId);
    expect(aNote).toBeDefined();
    expect(aNote.role).toBe("sent");
    expect(aNote.replied).toBe(false);

    // inbox B (received)
    const inboxB = await request(app).get("/api/notes/inbox").set("Authorization", `Bearer ${tokenB}`);
    expect(inboxB.status).toBe(200);
    const bNote = inboxB.body.notes.find((n: any) => n.id === noteId);
    expect(bNote).toBeDefined();
    expect(bNote.role).toBe("received");

    // A tries to reply (should be 403)
    const aReply = await request(app).post(`/api/notes/${noteId}/reply`).set("Authorization", `Bearer ${tokenA}`).send({ content: "I reply to myself" });
    expect(aReply.status).toBe(403);

    // B replies
    const bReply = await request(app).post(`/api/notes/${noteId}/reply`).set("Authorization", `Bearer ${tokenB}`).send({ content: "thanks" });
    expect(bReply.status).toBe(201);

    // B inbox should now be empty
    const inboxBAfter = await request(app).get("/api/notes/inbox").set("Authorization", `Bearer ${tokenB}`);
    expect(inboxBAfter.status).toBe(200);
    expect(inboxBAfter.body.notes.length).toBe(0);

    // A still sees sent copy and replied === true
    const inboxAAfter = await request(app).get("/api/notes/inbox").set("Authorization", `Bearer ${tokenA}`);
    const aNoteAfter = inboxAAfter.body.notes.find((n: any) => n.id === noteId);
    expect(aNoteAfter).toBeDefined();
    expect(aNoteAfter.replied).toBe(true);
  });
});
