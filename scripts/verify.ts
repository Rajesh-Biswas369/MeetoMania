import assert from "node:assert/strict";
import {
  MATE_ID_ALPHABET,
  generateCandidateMateId,
  generateRoomCode,
  generateUniqueMateId,
  isValidMateId,
  extractRoomCode,
} from "../src/lib/mateId";
import { User } from "../src/models/User";
import { Meeting } from "../src/models/Meeting";
import { Invite } from "../src/models/Invite";
import {
  cleanupRoomIfEmpty,
  getOrCreateRoom,
  getRoom,
} from "../socket-server/src/socket/roomStore";

async function runTests() {
  console.log("1. Testing 6-character MM ID (mateId) generator & validation...");
  const forbidden = ["0", "O", "1", "I", "L"];
  for (let i = 0; i < 200; i++) {
    const id = generateCandidateMateId();
    assert.equal(id.length, 6);
    assert.equal(isValidMateId(id), true);
    for (const ch of forbidden) {
      assert.equal(id.includes(ch), false, `Forbidden char ${ch} found in ${id}`);
    }
    for (const ch of id) {
      assert.equal(MATE_ID_ALPHABET.includes(ch), true);
    }
  }
  assert.equal(isValidMateId("K7M9P2"), true);
  assert.equal(isValidMateId("K7M9O2"), false);
  assert.equal(isValidMateId("K7M912"), false);
  assert.equal(isValidMateId("SHORT"), false);

  let attempts = 0;
  const uniqueId = await generateUniqueMateId(async () => {
    attempts += 1;
    return attempts < 3; // simulate 2 collisions before succeeding
  });
  assert.equal(attempts, 3);
  assert.equal(isValidMateId(uniqueId), true);

  console.log("2. Testing room code generation & extraction...");
  const rc = generateRoomCode();
  assert.match(rc, /^mm-[a-z0-9]{4}-[a-z0-9]{3}$/);
  assert.equal(extractRoomCode(`https://meetmate.app/room/${rc}`), rc);
  assert.equal(extractRoomCode(`  ${rc.toUpperCase()}  `), rc);

  console.log("3. Testing Mongoose schemas & Invite 24h TTL index...");
  assert.ok(User.schema.path("mateId"));
  assert.ok(User.schema.path("googleId"));
  assert.ok(Meeting.schema.path("roomCode"));
  const inviteCreatedAt = Invite.schema.path("createdAt");
  assert.ok(inviteCreatedAt);
  const indexes = Invite.schema.indexes();
  const hasTtl = indexes.some(
    ([fields, opts]) =>
      "createdAt" in fields &&
      (opts as { expireAfterSeconds?: number }).expireAfterSeconds === 86400
  );
  assert.equal(hasTtl, true, "Invite schema must define 86400s TTL index");

  console.log("4. Testing RoomStore lifecycle & cleanup...");
  const room = getOrCreateRoom("mm-test-123");
  room.peers.set("sock-1", {
    socketId: "sock-1",
    userId: "u1",
    mateId: "K7M9P2",
    name: "Tester",
    avatar: "",
    micOn: true,
    camOn: true,
    screenSharing: false,
    handRaised: false,
  });
  assert.ok(getRoom("mm-test-123"));
  room.timerInterval = setInterval(() => {}, 10000);
  room.gameInterval = setInterval(() => {}, 10000);
  room.peers.delete("sock-1");
  cleanupRoomIfEmpty("mm-test-123");
  assert.equal(getRoom("mm-test-123"), undefined);

  console.log("All MeetMate verification checks passed!");
}

runTests().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
