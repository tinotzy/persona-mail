import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidEmail } from "../lib/email.ts";

// Addresses on the domains required by the bug report.
test("accepts @gmail.com addresses", () => {
  assert.equal(isValidEmail("mvnfxeu@gmail.com"), true);
  assert.equal(isValidEmail("test.user+tag@gmail.com"), true);
});

test("accepts @googlemail.com addresses", () => {
  assert.equal(isValidEmail("mvnfxeu@googlemail.com"), true);
  assert.equal(isValidEmail("someone@googlemail.com"), true);
});

test("accepts @smartnator.com addresses (upstream provider domain)", () => {
  assert.equal(isValidEmail("mvnfxeu@smartnator.com"), true);
  assert.equal(isValidEmail("a.b-c@smartnator.com"), true);
});

test("accepts other well-formed domains the scraper may return", () => {
  assert.equal(isValidEmail("user@example.org"), true);
  assert.equal(isValidEmail("user@mail.sub.example.co.uk"), true);
});

test("rejects malformed addresses", () => {
  assert.equal(isValidEmail(""), false);
  assert.equal(isValidEmail("   "), false);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("mvnfxeu@smartnator"), false); // no TLD dot
  assert.equal(isValidEmail("mvnfxeu@@smartnator.com"), false);
  assert.equal(isValidEmail("mvn fxeu@smartnator.com"), false); // space
  assert.equal(isValidEmail("@smartnator.com"), false); // no local part
  assert.equal(isValidEmail("mvnfxeu@"), false); // no domain
  assert.equal(isValidEmail("mvnfxeu@.com"), false);
});

test("rejects overlong addresses", () => {
  const local = "a".repeat(250);
  assert.equal(isValidEmail(`${local}@smartnator.com`), false);
});

test("trims whitespace before validating", () => {
  assert.equal(isValidEmail("  mvnfxeu@smartnator.com  "), true);
});
