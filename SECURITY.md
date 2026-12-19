# Security Policy

## Reporting a vulnerability

Please do not open a public issue for security vulnerabilities. Instead,
report them privately to the maintainer through GitHub's private
vulnerability reporting for this repository, or by contacting the
repository owner directly.

Include a description of the issue, steps to reproduce, and the potential
impact. We will acknowledge the report and work on a fix before any public
disclosure.

## Handling secrets

- Never commit real credentials, API keys, tokens, `.env` files, or
  production data to this repository.
- Configure all secrets through environment variables (see
  `backend/.env.example`) or the in-app settings.
- If a secret is ever committed, treat it as compromised: revoke/rotate it
  immediately, in addition to removing it from the repository history.
- Use fictional data only in examples, seeds, screenshots and tests.

## Supported versions

This project is under active development; security fixes are applied to the
latest version on the `main` branch.
