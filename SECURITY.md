# Security Policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them
privately to the maintainer, Aaron Samuvel (aaronsamuvel@zohomail.in),
with a description of the issue, steps to reproduce, and the impact you
observed. You will get an acknowledgement as soon as possible, and a fix
or mitigation plan once the report is confirmed.

## Scope notes

Chakra3D is a public, read-only car showcase: it has no user accounts,
no payments and no personal data. The main risks are therefore the
Spring Boot backend and its deployment configuration. Never commit
secrets or `.env` files; use environment variables. Car imagery on the
site is our own rendered frame packs, not third-party photography.
