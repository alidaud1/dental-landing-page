import { randomBytes, scryptSync } from "node:crypto";
// Read via stdin: the password is never passed as a command-line argument.
let value = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  value += chunk;
});
process.stdin.on("end", () => {
  const password = value.replace(/\r?\n$/, "");
  if (password.length < 14 || password.length > 256) {
    console.error("Use a unique password of 14–256 characters.");
    process.exitCode = 1;
    return;
  }
  const salt = randomBytes(16).toString("hex");
  console.log(`${salt}:${scryptSync(password, salt, 64).toString("hex")}`);
});
