# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security issues.

Report vulnerabilities privately via a
[GitHub security advisory](https://github.com/wayneleelwc/dsh-digital-buddy/security/advisories/new)
or email the maintainers directly. Please include:

- A description of the issue
- Steps to reproduce (adapter, config, and input involved)
- Affected version(s)

We aim to acknowledge reports within a few days and to publish a fix before
public disclosure.

## Supported versions

Only the latest released version receives security fixes. The project is
currently in early development (v0.1.x) and under rapid iteration.

## Security considerations for deployers

- **Set `allowedUserIds` on every adapter.** An empty allow-list means anyone
  who can reach the adapter can drive the agent — which can execute host tools.
- IM messages enter dsh sessions as plugin-originated user messages; they do
  not bypass the deployment's approval/guardrail policy, but treat them like
  any other user input.
- Keep platform secrets (`accessToken`, tokens) in the profile's
  `cordis.patch.yml` and out of version control.
- Bind `onebot.host` to a trusted interface; expose it publicly only when you
  understand the risk.
