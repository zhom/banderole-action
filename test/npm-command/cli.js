#!/usr/bin/env node
import { readFileSync } from "node:fs";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

const { _: files } = yargs(hideBin(process.argv)).demandCommand(1).parse();
for (const file of files) {
  const words = readFileSync(file, "utf8").split(/\s+/).filter(Boolean).length;
  console.log(`${words} words in ${file}`);
}
