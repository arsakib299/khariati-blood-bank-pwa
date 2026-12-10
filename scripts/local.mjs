// Local testing: starts the Firebase emulator + the app (starts with an empty database).
// Run: npm run local   → open http://localhost:3000
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, watchFile, writeFileSync } from "node:fs";
import net from "node:net";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const project = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-khariati";
const superEmail = env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "admin@khariati.test";

// 1. Rules with the local admin email
mkdirSync(".local", { recursive: true });
const syncRules = () =>
  writeFileSync(".local/firestore.rules", readFileSync("firestore.rules", "utf8").replaceAll("YOUR_GMAIL@gmail.com", superEmail));
syncRules();
watchFile("firestore.rules", { interval: 1000 }, syncRules); // emulator reloads rules automatically

// 2. Emulator (data is saved in .emulator-data when you stop with Ctrl+C)
const fresh = !existsSync(".emulator-data");
const emuArgs = ["firebase", "emulators:start", "--project", project, "--export-on-exit=.emulator-data"];
if (!fresh) emuArgs.push("--import=.emulator-data");
const emu = spawn("npx", emuArgs, { stdio: ["ignore", "pipe", "inherit"], shell: true });
emu.stdout.on("data", (d) => {
  const s = d.toString();
  if (/error|All emulators ready/i.test(s)) process.stdout.write("[firebase] " + s);
});

emu.on("exit", (code) => {
  console.error(`\n✗ Firebase emulator stopped (code ${code}). Check the error above.`);
  process.exit(1);
});

const waitPort = (port) =>
  new Promise((resolve) => {
    const tryIt = () => {
      const sock = net.connect(port, "127.0.0.1", () => {
        sock.end();
        resolve();
      });
      sock.on("error", () => setTimeout(tryIt, 700));
    };
    tryIt();
  });

await waitPort(8085);
await waitPort(9099);
console.log("✓ Firebase emulator ready  (data viewer: http://localhost:4000)");


// 3. App
const app = spawn("npx", ["next", "dev", "-H", "0.0.0.0", "-p", "3000"], { stdio: "inherit", shell: true });
console.log("\n🩸 App: http://localhost:3000\n");

const stop = () => {
  app.kill("SIGINT");
  emu.kill("SIGINT");
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
