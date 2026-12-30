# Agent instructions

- `action.yml` and `bundle.mjs` bundle a project. `prepare/` sets up Node.js, installs and builds. `.github/workflows/release.yml` is the reusable workflow, and it uses both at the tag `v1`.
- The scripts use only Node.js built-ins, so there is no build step.
- To release: push to `main`, wait for the Test workflow, tag `v1.x.y`, make a GitHub release with "Publish this Action to the GitHub Marketplace", and move the tag `v1` to it. After that, run the "Test the release workflow" workflow.
- The default of `version` in `action.yml` needs a new range when banderole-cli gets a new minor version. An input of `action.yml` is also an input of `release.yml`.
