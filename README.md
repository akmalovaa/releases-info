# Releases info

Instructions for your AI agent and a simple dashboard that shows which of your services need updating.

Ask your agent to check for updates. It reads the release notes for each service and explains what's new and useful, which vulnerabilities were fixed and what might break. Then it recommends updating now, waiting or skipping the update.

Your agent doesn't install anything. It saves its reviews as Markdown files, and the dashboard displays them.

[Quick start](#quick-start) · [Try the demo](#try-the-demo) · [Sample review](examples/nginx.md) · [Comparison](#how-it-compares) · [Русский](README.ru.md)

![Ten services on the dashboard with the NGINX review for edge-01 open.](docs/updates.en.png)

## Pros and cons

- Any service works as long as your agent can check its version and find the release notes.
- Apps in Docker and Kubernetes, databases, Proxmox and RouterOS on your home router can all go on the same list.
- You don't need to write scripts or set up integrations for each service.
- If you skipped several releases, your agent checks them all.
- Every review links to its sources. You can attach [the file](examples/nginx.md) to an issue and discuss it with your team.
- The dashboard runs without a database or API key.
- Your agent writes reviews in your language. The dashboard is available in English and Russian.

**The downside** is that you need your AI agent for each new check, and each run uses tokens.

## Quick start

```sh
git clone https://github.com/akmalovaa/releases-info.git
cd releases-info
```

### Check your services

Open the project folder in your coding agent, such as Claude Code or Codex, and send it this request. Replace Immich and `media-server` with your own service and server names.

```text
Follow the instructions in AGENTS.md.
Add Immich on media-server and check whether it's worth updating.
Start the dashboard locally and send me the URL.
```

Your agent needs Node.js 24+, npm and read-only access to your systems.

You can also point it to a Compose file. Try `Find the services in ~/infra/compose.yaml and check them for updates`. Your agent will show you the list and ask which services to add.

Next time, just ask it to `Check for updates`.

### Try the demo

See a sample NGINX review without an agent, an API key or access to any servers. You only need Docker.

```sh
cp -i examples/nginx.md services/
docker compose up -d --build
```

Open [localhost:8000](http://localhost:8000/#nginx). The host is fictional. The release and vulnerability data is real as of December 30, 2026.

If port 8000 is busy, add `RELEASES_INFO_PORT=8080` to a local `.env` file, rerun Compose and open [localhost:8080](http://localhost:8080/#nginx).

When you're done, run `docker compose down` and delete the sample file `services/nginx.md`.

<details>
<summary><b>Run without Docker</b></summary>

Copy the sample as shown above, then run these commands with Node.js 24+ and open the URL Vite prints.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

</details>

## Tailor the review

Tell your agent what matters to you. It saves the details in the [service file](docs/services.md#file-format) and uses them in future checks.

- “We use LDAP to log in to Nextcloud. Let me know if we'll need to change any settings.”
- “Stay on NGINX 1.30.” Your agent will recommend a patch for that branch and list any newer versions.
- “NGINX runs on staging, prod-1 and prod-2.” One review shows which servers are still on the old version.

## How it compares

There's no built-in scheduler or notification service. You can keep using your existing tool for release alerts.

| What you need | Project |
|---|---|
| Decide which services to update and why | **releases-info** |
| Release alerts or Docker image notifications | [Argus](https://github.com/release-argus/Argus) or [Diun](https://github.com/crazy-max/diun) |
| Container monitoring and automatic updates | [What's Up Docker](https://github.com/getwud/wud) or [Drydock](https://github.com/CodesWhat/drydock) |
| Record update decisions and get alerts in one app | [Software Release Radar](https://github.com/muhdusama/Software-Release-Radar) |
| Dependency update pull requests | [Renovate](https://github.com/renovatebot/renovate) |

## Data and access

- Only your agent needs access to your systems. [AGENTS.md](AGENTS.md) tells it not to change anything, but that's only an instruction. Read-only access is safer.
- The dashboard reads the files in `services/` every 15 seconds. Git ignores them, so back them up separately.
- **There is no login.** By default, the dashboard is only available on the machine it runs on. Anyone who can open it can read the files, including hostnames and commands. Keep secrets out of them.
- Browsers load service icons from external URLs. Remove `icon` from a file to avoid this.

## Development

With Node.js 24+, run the tests, build the dashboard and validate your files.

```sh
npm --prefix frontend ci
npm --prefix frontend run verify
```

For a local preview, run `npm --prefix frontend run dev`. For CLI commands, run `node frontend/cli --help`.

## Feedback

Did your agent miss a release, or is something unclear? [Open an issue](https://github.com/akmalovaa/releases-info/issues/new).

## License

[MIT](LICENSE)
