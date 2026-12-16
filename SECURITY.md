# Security

Please report problems privately, not in a public issue:
[open a private security advisory](https://github.com/ergini/spotter/security/advisories/new).

Include the version, your system, the steps to reproduce with sample data, and what you think the impact is. Never send an API key in a report. If a key may have leaked, revoke it at the provider first.

Spotter sends a screenshot only to the provider you chose. It has no telemetry. Reports about anything that sends more than that, that lets a model act without the dial's checks, or that changes a downloaded file, are the most useful ones.

The engine under Spotter is Opensky. Its own security notes are in [desktop/SECURITY.md](desktop/SECURITY.md) and still apply to the parts it provides.
