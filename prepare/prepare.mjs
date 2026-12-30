import { execSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Banderole packs this version when the project names none. Native modules need the same one. */
const DEFAULT_NODE_VERSION = "22";

const MANAGERS = [
  { lockfile: "pnpm-lock.yaml", name: "pnpm", install: "pnpm install --frozen-lockfile" },
  { lockfile: "yarn.lock", name: "yarn", install: "yarn install" },
  { lockfile: "package-lock.json", name: "npm", install: "npm ci" },
  { lockfile: "npm-shrinkwrap.json", name: "npm", install: "npm ci" },
];

const workspace = process.cwd();
const project = resolve(process.env.INPUT_PROJECT || ".");

/** The project and the directories above it, up to the root of the repository. */
function* directories() {
  for (let directory = project; ; directory = dirname(directory)) {
    yield directory;
    if (directory === workspace || directory === dirname(directory)) return;
  }
}

const manifest = (directory) => {
  const path = join(directory, "package.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
};

function nodeVersion() {
  for (const directory of directories()) {
    for (const file of [".nvmrc", ".node-version"]) {
      const path = join(directory, file);
      const version = existsSync(path) && readFileSync(path, "utf8").trim();
      if (version) return version;
    }
  }
  return DEFAULT_NODE_VERSION;
}

function packageManager() {
  for (const root of directories()) {
    const manager = MANAGERS.find(({ lockfile }) => existsSync(join(root, lockfile)));
    if (manager) return { ...manager, root };
  }
  return { name: "npm", install: "npm install --no-audit --no-fund", root: project };
}

const run = (command, cwd) => {
  console.log(`$ ${command}`);
  execSync(command, { cwd, stdio: "inherit" });
};

/** Install pnpm or yarn in the version that "packageManager" names. */
function installManager({ name, root }) {
  if (name === "npm") return;
  const [, pinned] = /^(?:pnpm|yarn)@(\d[\w.-]*)/.exec(manifest(root).packageManager ?? "") ?? [];
  const modernYarn = name === "yarn" && pinned && Number.parseInt(pinned, 10) > 1;
  const source = modernYarn ? "@yarnpkg/cli-dist" : name;
  run(`npm install --global --no-audit --no-fund ${source}@${pinned ?? "latest"}`, root);
}

switch (process.argv[2]) {
  case "detect":
    appendFileSync(process.env.GITHUB_OUTPUT, `node-version=${nodeVersion()}\n`);
    break;
  case "install": {
    const manager = packageManager();
    installManager(manager);
    run(manager.install, manager.root);
    break;
  }
  case "build":
    if (manifest(project).scripts?.build) run(`${packageManager().name} run build`, project);
    else console.log('No "build" script in package.json.');
    break;
  default:
    throw new Error("Usage: node prepare.mjs detect|install|build");
}
