# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `.github/` community files: issue/PR templates, CI workflow, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`.

### Changed

- Hardened the bridge: reply a clear error when agent creation fails, guard `splitText` against non-positive lengths, and ignore messages after `stop()`.
- Extracted `splitText`/`assistantText` into `lib/text.js` for isolated testing.

## [0.1.0] - 2026-08-16

### Added

- Initial release: a two-layer gate + agent digital companion for DeepSeek Harness.
- Gate adapters: OneBot v11 / QQ (reverse WebSocket) and a local mock (stdin + HTTP).
- Agent orchestrator: per-channel profiles (persona, preset, model, tool mask) with `platform:chatId` routing.
- Per-chat agent sessions, allow-list, idle reaping, and `/help` `/reset` `/status` `/model` commands.
- Bilingual README and example profile configuration.
