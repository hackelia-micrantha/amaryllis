# Agent guidance

Follow the [shared engineering standards](https://github.com/hackelia-micrantha/.github/blob/main/docs/standards/README.md).

## Project-specific requirements

- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the Yarn workspace and native example builds, and [docs/security-model.md](docs/security-model.md) for trust boundaries. Model output is untrusted structured data; registered components and application policy remain authoritative, not generated executable UI.
- Verify changed native behavior on the affected platform using the example app; JavaScript-only checks do not establish native qualification.
