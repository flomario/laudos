# Contributing to Laudos

Thanks for your interest in improving Laudos, an open-source system for
veterinary diagnostic imaging reports (radiology and ultrasonography).

## Getting started

1. Fork the repository and clone your fork.
2. Follow the setup instructions in the [README](README.md) for the backend
   (FastAPI/PostgreSQL/Redis) and frontend (React/TypeScript/Vite).
3. Create a branch for your change: `git checkout -b feat/short-description`.

## Guidelines

- Keep changes focused; one feature or fix per pull request.
- Match the existing code style in the area you touch.
- Never commit secrets, real credentials, `.env` files, production data, or
  real patient/tutor/clinic information. Use fictional data in examples,
  seeds and tests.
- If you change database models, include an Alembic migration.
- Describe what you changed and how you tested it in the pull request.

## Reporting issues

Open a GitHub issue with steps to reproduce, expected vs. actual behavior,
and your environment (OS, Python/Node versions, deployment mode). For
security vulnerabilities, do not open a public issue — see
[SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions will be licensed under
the MIT License.
