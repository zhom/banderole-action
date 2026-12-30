# Banderole GitHub Action

Makes one executable from a Node.js project with [Banderole](https://github.com/zhom/banderole). The executable contains the app, its installed dependencies and Node.js, so the people who run it do not need Node.js. The action is free and open source, and needs no account.

## Release executables for six systems

This workflow runs for each version tag. It installs the dependencies, runs the "build" script, bundles the project on Linux, macOS and Windows (x64 and arm64), and adds six archives and a `SHA256SUMS` file to the GitHub release.

```yaml
name: Release
on:
  push:
    tags: ["v*"]
permissions:
  contents: write
jobs:
  executables:
    uses: zhom/banderole-action/.github/workflows/release.yml@v1
    with:
      keep-cwd: true # for a command-line tool that reads files of its user
      test: README.md
```

The app starts from "main" in package.json, then "bin", then `index.js`. The names of the archives are `<name>-linux-x64.tar.gz`, `<name>-macos-arm64.tar.gz`, `<name>-windows-x64.zip` and so on. Without a tag, the workflow keeps the archives as artifacts of the run.

| Input | Default | |
| --- | --- | --- |
| `project` | `.` | the directory with the package.json of the app |
| `entry` | "main", "bin" or `index.js` | the file that starts the app, for example `dist/main.js` |
| `include` | | files and directories to pack besides the build directory, for example `templates locales`. Without it, only the build directory (such as `dist`), package.json and the dependencies are packed |
| `name` | the name in package.json, without its scope | the name of the executable |
| `keep-cwd` | `false` | `true` for a command that reads files of its user. The app then starts in the directory of the user |
| `build` | the "build" script | another build command |
| `test` | | arguments for one test run of each executable in the root of the checkout, with spaces between them. Choose a command that does real work: `--version` also passes when a file is missing |
| `systems` | all six | for example `linux-x64 macos-arm64` |

It uses npm, pnpm or yarn, as the lockfile says, and the Node.js version of `.nvmrc` or `.node-version`. Without one of these files the version is Node.js 22.

## Bundle in your own job

The action bundles for the system of the runner:

```yaml
steps:
  - uses: actions/checkout@v7
  - uses: actions/setup-node@v7
    with:
      node-version-file: .nvmrc
  - run: npm ci && npm run build --if-present
  - id: bundle
    uses: zhom/banderole-action@v1
    with:
      entry: dist/server.js
  - uses: actions/upload-artifact@v7
    with:
      name: server
      path: ${{ steps.bundle.outputs.archive }}
```

The inputs are `project`, `entry`, `include`, `name`, `keep-cwd` and `test`, as in the table, and `version` for the version of [banderole-cli](https://www.npmjs.com/package/banderole-cli).

| Output | |
| --- | --- |
| `executable` | the path of the executable |
| `archive` | the path of the archive with the executable. An artifact does not keep the permission to run a file, so upload the archive |
| `system` | for example `linux-x64` or `windows-arm64` |
| `bytes` | the size of the executable |

## Signing

On macOS the executable has an ad hoc signature, and macOS blocks it after a download in a browser until you sign and notarize it with your own identity. On Windows, sign it with `signtool`. Do this after the action, with the path in `executable`.

## License

MIT
