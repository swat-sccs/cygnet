import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createRemoteJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT, type KeyLike } from "jose";
import { registryClient } from "./claims.ts";
import { isKeycloakOutage } from "./outage.ts";
import { summarize } from "./summary.ts";

const token = (roles: unknown, extra = {}) => ({
  azp: "clubs",
  resource_access: { cygnet: { roles } },
  ...extra,
});

test("a client needs the reader role on Cygnet's own client", () => {
  assert.equal(registryClient(token(["registry-reader"]), "cygnet"), "clubs");
  assert.equal(registryClient(token(["other"]), "cygnet"), null);
  assert.equal(registryClient(token("registry-reader"), "cygnet"), null);
  assert.equal(registryClient({ azp: "clubs" }, "cygnet"), null);
  // The same role name granted on another client or realm-wide does not count.
  assert.equal(
    registryClient(
      {
        azp: "clubs",
        resource_access: { clubs: { roles: ["registry-reader"] } },
        realm_access: { roles: ["registry-reader"] },
      },
      "cygnet"
    ),
    null
  );
  assert.equal(registryClient(token(["registry-reader"], { azp: undefined }), "cygnet"), null);
});

test("the summary folds small and odd class years into other", () => {
  assert.deepEqual(
    summarize([
      { year: "2028", count: 400 },
      { year: "2027", count: 390 },
      { year: " 2027", count: 10 },
      { year: "2031", count: 2 },
      { year: null, count: 7 },
    ]),
    {
      total: 809,
      classYears: [
        { year: "2027", count: 400 },
        { year: "2028", count: 400 },
      ],
      other: 9,
    }
  );
});

test("the summary accepts class years stored as numbers", () => {
  assert.deepEqual(summarize([{ year: 2027, count: 400 }]), {
    total: 400,
    classYears: [{ year: "2027", count: 400 }],
    other: 0,
  });
});

test("a Keycloak outage is told apart from a bad token", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const jwks = JSON.stringify({ keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256" }] });
  const sign = (key: KeyLike, expires: string | number) =>
    new SignJWT({}).setProtectedHeader({ alg: "RS256", kid: "k" }).setExpirationTime(expires).sign(key);
  const good = await sign(privateKey, "1h");

  let answer = { status: 200, body: jwks };
  const server = createServer((_, response) => {
    response.writeHead(answer.status).end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  const failure = (token: string) =>
    jwtVerify(token, createRemoteJWKSet(url)).then(
      () => null,
      (error: unknown) => (isKeycloakOutage(error) ? "outage" : "bad token")
    );

  try {
    assert.equal(await failure(good), null);
    assert.equal(await failure(await sign(other.privateKey, "1h")), "bad token");
    assert.equal(await failure(await sign(privateKey, 1)), "bad token");
    assert.equal(await failure("not-a-token"), "bad token");
    for (const [status, body] of [[502, "Bad Gateway"], [200, "<html>"], [200, "{}"]] as const) {
      answer = { status, body };
      assert.equal(await failure(good), "outage", `${status} ${body}`);
    }
  } finally {
    server.close();
  }
  assert.equal(await failure(good), "outage", "connection refused");
});
