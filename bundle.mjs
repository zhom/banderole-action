import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";

const windows = process.platform === "win32";
const input = (name) => (process.env[`INPUT_${name}`] ?? "").trim();
const temporary = mkdtempSync(join(process.env.RUNNER_TEMP, "banderole-"));

function fail(message) {
  console.log(`::error::${message.replaceAll("%", "%25").replaceAll("\n", "%0A")}`);
  process.exit(1);
}

/** Install banderole-cli outside of the project, so that the project does not change. */
function loadBanderole(version) {
  if (!/^[\w.^~-]+$/.test(version)) fail(`"${version}" is not a version of banderole-cli.`);
  const directory = join(temporary, "cli");
  mkdirSync(directory);
  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({ private: true, dependencies: { "banderole-cli": version } }),
  );
  // npm is a .cmd file on Windows and needs a shell. The command has no input in it.
  execFileSync("npm install --no-audit --no-fund --loglevel=error", {
    cwd: directory,
    shell: true,
    stdio: "inherit",
  });
  return createRequire(join(directory, "package.json"))("banderole-cli");
}

/** An archive, because an artifact does not keep the permission to execute a file. */
function pack(executable, name, system) {
  const archive = join(temporary, `${name}-${system}${windows ? ".zip" : ".tar.gz"}`);
  // This tar of Windows also writes zip files. The one in Git Bash does not.
  const tar = windows ? join(process.env.SystemRoot, "System32", "tar.exe") : "tar";
  const format = windows ? "-acf" : "-czf";
  execFileSync(tar, [format, archive, "-C", dirname(executable), basename(executable)], {
    // Without this, tar on macOS adds a second file with metadata.
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });
  return archive;
}

const { bundle } = loadBanderole(input("VERSION"));
const project = input("PROJECT") || ".";
const manifest = join(project, "package.json");
if (!existsSync(manifest)) fail(`${manifest} does not exist. Set "project" to the directory of the app.`);
const { name: packageName } = JSON.parse(readFileSync(manifest, "utf8"));
const name = input("NAME") || packageName?.split("/").pop() || "app";

const result = await bundle({
  project,
  entry: input("ENTRY") || undefined,
  include: input("INCLUDE").split(/\s+/).filter(Boolean),
  output: join(temporary, "executable", windows ? `${name}.exe` : name),
  keepCwd: input("KEEP_CWD") === "true",
}).catch((error) => fail(error.message));
for (const warning of result.warnings) console.log(`::warning::${warning}`);

const test = input("TEST");
if (test) {
  const { status, signal, error } = spawnSync(result.output, test.split(/\s+/), { stdio: "inherit" });
  if (status !== 0) fail(`The test run "${name} ${test}" failed: ${error?.message ?? signal ?? `exit code ${status}`}`);
}

const [os, architecture] = result.platform.split("-");
const system = `${{ darwin: "macos", win32: "windows" }[os] ?? os}-${architecture}`;
const outputs = {
  executable: result.output,
  archive: pack(result.output, name, system),
  system,
  bytes: result.bytes,
};
for (const [key, value] of Object.entries(outputs)) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
}
appendFileSync(
  process.env.GITHUB_STEP_SUMMARY,
  `\`${basename(result.output)}\` for ${system}: ${(result.bytes / 1e6).toFixed(1)} MB, Node.js ${result.nodeVersion}\n`,
);
