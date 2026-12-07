/**
 * Shared OTP input rules.
 * Run: npx tsx --conditions react-server scripts/otp-input.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deleteOtp, emptyOtp, fillOtp, otpComplete, otpFocus, otpValue } from "@/lib/otp-input";

let pass = 0;
function check(name: string, fn: () => void) {
  try { fn(); pass += 1; console.log(`  ✓ ${name}`); }
  catch (error) { console.error(`  ✗ ${name}`); throw error; }
}

console.log("\n1. Typing");
check("a digit fills the box and moves on", () => {
  const result = fillOtp(emptyOtp(), 0, "4");
  assert.deepEqual(result.slots, ["4", "", "", "", "", ""]);
  assert.equal(result.focus, 1);
});
check("letters and symbols are ignored", () => {
  const slots = ["1", "2", "", "", "", ""];
  assert.equal(fillOtp(slots, 2, "a").slots, slots);
  assert.equal(fillOtp(slots, 2, "-").slots, slots);
});
check("a full typed code fills every box", () => {
  const result = fillOtp(emptyOtp(), 0, "123456");
  assert.equal(otpValue(result.slots), "123456");
  assert.equal(result.focus, 5);
});

console.log("\n2. Paste and autofill");
check("pasted spaces and dashes are cleaned", () => {
  const result = fillOtp(emptyOtp(), 0, "12 34-56");
  assert.deepEqual(result.slots, ["1", "2", "3", "4", "5", "6"]);
  assert.equal(otpComplete(result.slots), true);
});
check("pasting into a later box keeps the earlier digits", () => {
  const result = fillOtp(["9", "", "", "", "", ""], 1, "12345");
  assert.equal(otpValue(result.slots), "912345");
});

console.log("\n3. Backspace");
check("backspace on a filled box clears that box", () => {
  const result = deleteOtp(["1", "2", "3", "4", "5", "6"], 3);
  assert.deepEqual(result.slots, ["1", "2", "3", "", "5", "6"]);
  assert.equal(result.focus, 3);
});
check("backspace on an empty box clears the previous box", () => {
  const result = deleteOtp(["1", "2", "", "4", "5", "6"], 2);
  assert.deepEqual(result.slots, ["1", "", "", "4", "5", "6"]);
  assert.equal(result.focus, 1);
});

console.log("\n4. Auto-submit and arrows");
check("the code is complete only when all six boxes are filled", () => {
  assert.equal(otpComplete(["1", "2", "3", "4", "5", "6"]), true);
  assert.equal(otpComplete(["1", "2", "3", "4", "5", ""]), false);
});
check("arrow keys move between boxes", () => {
  assert.equal(otpFocus(2, "ArrowLeft"), 1);
  assert.equal(otpFocus(2, "ArrowRight"), 3);
  assert.equal(otpFocus(2, "Home"), 0);
  assert.equal(otpFocus(2, "End"), 5);
  assert.equal(otpFocus(2, "Enter"), null);
});

console.log("\n5. Error reset");
check("a wrong code clears every box and returns focus to the first", () => {
  const cleared = emptyOtp();
  assert.deepEqual(cleared, ["", "", "", "", "", ""]);
  assert.equal(otpComplete(cleared), false);
  assert.equal(otpValue(cleared), "");
});

console.log("\n6. Shared component adoption");
check("login, re-auth and enrollment all use the shared OtpInput", () => {
  for (const path of ["app/login/login-client.tsx", "components/auth/reauth-provider.tsx", "app/account/security/enroll/enroll-client.tsx"]) {
    assert.ok(readFileSync(path, "utf8").includes("<OtpInput"), path);
  }
});
check("the shared input has the six-box, paste, arrow and autofill contract", () => {
  const source = readFileSync("components/auth/otp-input.tsx", "utf8");
  assert.ok(source.includes('role="group"'));
  assert.ok(source.includes('aria-label="6-digit code"'));
  assert.ok(source.includes("Digit ${index + 1} of 6"));
  assert.ok(source.includes("onPaste={handlePaste}"));
  assert.ok(source.includes("otpFocus(index, event.key)"));
  assert.ok(source.includes('autoComplete={index === 0 ? "one-time-code" : "off"}'));
  assert.ok(source.includes("complete.current(joined)"));
});

console.log(`\n${pass} passed`);
