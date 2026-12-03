![Sanket Banner](assets/readme-banner.svg)

# Sanket

Continuous Indian Sign Language (ISL) recognition and translation.

Initial target: recognize continuous ISL and translate it into Marathi text.
Longer term: support additional languages and spoken-language output.

Status: early stage. The repository currently holds project tooling and CI only; there is no model or data code yet.

## Development setup

Sanket uses [uv](https://docs.astral.sh/uv/) for the environment.

```bash
uv sync
uv run pre-commit install
uv run pytest
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, commands and conventions.
