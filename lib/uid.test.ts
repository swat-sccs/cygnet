import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidUid, studentUid } from "./uid.ts";

test("maps a Swarthmore address to its uid", () => {
  assert.equal(studentUid("jdoe1@swarthmore.edu"), "jdoe1");
  assert.equal(studentUid(" jdoe1@Swarthmore.EDU "), "jdoe1");
});

test("ignores the same local part at any other domain", () => {
  for (const email of [
    "jdoe1@example.com",
    "jdoe1@swarthmore.edu.example.com",
    "jdoe1@sccs.swarthmore.edu",
    "jdoe1@notswarthmore.edu",
  ]) {
    assert.equal(studentUid(email), null, email);
  }
});

test("rejects missing and malformed addresses", () => {
  for (const email of [
    undefined,
    null,
    "",
    "jdoe1",
    "@swarthmore.edu",
    "a@b@swarthmore.edu",
    "../etc@swarthmore.edu",
  ]) {
    assert.equal(studentUid(email), null, String(email));
  }
});

test("uids cannot escape a directory", () => {
  assert.equal(isValidUid("jdoe1"), true);
  assert.equal(isValidUid("a..b"), false);
  assert.equal(isValidUid("a/b"), false);
});
