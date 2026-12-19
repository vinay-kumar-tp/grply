import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeIndianMobile, parseCsv, rowsFromSheet } from "../../src/lib/roster/parse.ts";

test("normalizes Indian mobile numbers and rejects others", () => {
  assert.equal(normalizeIndianMobile("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianMobile("+91-98765-43210"), "+919876543210");
  assert.equal(normalizeIndianMobile("09876543210"), "+919876543210");
  assert.equal(normalizeIndianMobile("1234567890"), null);
  assert.equal(normalizeIndianMobile("98765"), null);
});

test("reads CSV with quotes, CRLF and a header", () => {
  const rows = rowsFromSheet(parseCsv('Name,Mobile\r\n"Rao, Asha",98765 43210\r\nRavi,9123456789\r\n'));
  assert.deepEqual(rows, [
    { name: "Rao, Asha", phone: "98765 43210" },
    { name: "Ravi", phone: "9123456789" },
  ]);
});

test("detects column order from headers and from number-first data", () => {
  assert.deepEqual(rowsFromSheet([["Flat", "Phone", "Full name"], ["4B", "9876543210", "Asha"]]), [
    { name: "Asha", phone: "9876543210" },
  ]);
  assert.deepEqual(rowsFromSheet([[9876543210, "Asha"]]), [{ name: "Asha", phone: "9876543210" }]);
});

test("Excel numeric phones never become exponent notation", () => {
  assert.equal(rowsFromSheet([["Name", "Mobile"], ["Asha", 9876543210]])[0].phone, "9876543210");
});
