import assert from "node:assert/strict";
import { test } from "node:test";
import { registryClient } from "./claims.ts";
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
