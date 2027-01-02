# Security Policy

## Supported versions

Sanket is in early development. Only the latest release and the latest commit on `main` are
supported; fixes land on `main` first.

## Reporting a vulnerability

Please report security problems privately, not in a public issue or pull request.

1. Open the repository's **Security** tab and choose **Report a vulnerability**.
2. Describe what is affected (file, workflow or dependency), how to reproduce it, and the
   impact. A suggested fix helps but is not required.

If that option is not available to you, open a public issue titled "Security contact request"
with no details, and a maintainer will arrange a private channel.

The maintainers are volunteers. We aim to acknowledge a report within 7 days and to keep you
updated until it is resolved. We credit reporters who want credit.

## Scope

In scope:

- code in this repository, CI workflows and their permissions;
- the website, <https://www.learnsanket.in/>;
- the database and storage rules in `web/supabase/`;
- vulnerable or malicious dependencies in `uv.lock` and in the npm packages of `web/`.

Out of scope: vulnerabilities in third-party packages or services that should be reported upstream.

Please do not send heavy traffic to the website, and do not change or read other people's data.

The [security guide](docs/security.md) says what we protect and what we do in an emergency.

## Secrets and private data

Never post credentials, tokens or private datasets in issues, pull requests or logs. If you
committed a secret by accident, revoke it first, then tell the maintainers privately.
