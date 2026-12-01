# Terun

Mobile-first, offline-first portal to record and approve business trips and expense reports,
attendance, overtime, leave, permits and on-call duty, with approvals along a configurable
tree hierarchy, multi-language UI and configurable email templates.

Status: **specification phase**, no application code yet.

| Where | What |
|-------|------|
| [docs/architecture.md](docs/architecture.md) | Living architecture: hexagonal layout, ports, rules, stack |
| [docs/process.md](docs/process.md) | Human-over-the-loop development, pipelines, Definition of Done |
| [openspec/changes/](openspec/changes/) | Proposed changes: proposal, BDD specs, design decisions, tasks |
| [openspec/specs/](openspec/specs/) | Accepted behaviour (filled as changes are archived) |
| [governance/](governance/) | Protected rules and agent guard |
| [CLAUDE.md](CLAUDE.md) | Rules for AI agents |

```bash
pnpm install
pnpm check   # validates specs and governance tooling
```

## License

[GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for users over a network,
you must offer them its source code. See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md)
and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
