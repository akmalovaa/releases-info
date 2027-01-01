# Checking services

Each service is one file, `services/<id>.md`. The agent fills it in and the dashboard shows it.
Copy the structure from [examples/nginx.md](../examples/nginx.md), a complete file for a fictional host.

Run commands from the repository root with Node.js 24 or newer. Install dependencies once with
`npm --prefix frontend ci`.

## Inventory

Run `node frontend/cli check --json`. This reads saved files only. Neither CLI command executes
the `check` field. Read the JSON even on a nonzero exit.

| Result | Meaning |
|---|---|
| `finished` | Complete files. Their versions may be out of date |
| `unfinished` | Valid drafts. Each entry gives the ID and what is missing |
| `problems` | File errors. Check these before assuming an empty inventory. Broken files appear in neither list |

If `services/nginx.md` is an unchanged copy of the example, it is only a demo. Skip it during checks and
treat a folder containing nothing else as empty. Replace it if the user really runs NGINX.

- **Validation only.** Report the result and stop here.
- **Discovery.** Look for new services when asked or when the inventory is empty. If you have no
  source yet, ask which host, Compose file or cluster to check. Use the user's configuration and
  running systems. Skip this dashboard's dependencies, the user's own applications and services
  already listed. Show the proposed additions and wait for confirmation before [creating files](#service-files).
- **Update check.** [Check each requested service](#check-each-service), or all services for a full check.
  Limit edits to the requested scope.

## Service files

When the user names a service to add, no further confirmation is needed.

1. Find where it runs in the user's configuration and running systems. If you can't, ask the user.
2. If the service already has a file with the same upgrade target, add the new `location` there.
   Otherwise find its official releases page and save a draft like the one below. The ID is the
   filename without `.md`, e.g. `caddy` for `services/caddy.md`.
3. [Check the service](#check-each-service) to fill in the rest.

```markdown
---
name: Caddy
releases_url: https://github.com/caddyserver/caddy/releases
---
```

Add, rename or remove the file itself to change the inventory. The dashboard picks up changes
on its next refresh. Keep templates and instructions elsewhere, because the page reads every visible
`.md` file in `services/`. Git ignores these files. Back them up privately if you want to keep a history.

## Check each service

Repeat steps 1–6 for each service.

1. **Read the file**, including `notes` and any pinned `branch`. Keep the old versions and review for comparison.
2. **Find the running version** at **each** location. Verify that `check` only reads state, then run it.
   Prefer running systems over files in git. If `check` is missing or broken, find and save a working
   read-only command.
3. **Look up releases** before editing the file. Repeat `--installed` for each distinct version you found.

   ```sh
   node frontend/cli releases caddy --json --installed 2.11.8 --installed 2.11.9
   ```

   | Field in `reports` | How to use it |
   |---|---|
   | `latest` | A candidate for the update target. The highest final release, limited to `branch` if it is set. It can be a Mainline release, so verify it as described below |
   | `toRead` | Releases to read, from the oldest installation up to `latest` |
   | `latestByBranch` | The last patch of each `major.minor`. Look up the installed branches and `newerBranches` here |
   | `manual` or `"isInstalledFound": false` | Verify the range on `releases_url`. When present, `missingInstalled` lists all installed versions missing from the fetched releases |

   Verify on the publisher's site that the target is stable and which branches are supported.
   See [special cases](#special-cases) for LTS or Mainline channels, unusual tags and backports.
4. **Decide what to write** based on **all** installations.

   | Situation | What to write |
   |---|---|
   | Every version matches `latest` | Remove `verdict` and everything below the YAML header |
   | The saved review covers the same installations and target | Keep it. Refresh any changed branch information and sources |
   | Anything else | Complete step 5, then write a [review](#review) |

5. **Compare the changes with the user's configuration** when a new review is needed. Open every release
   in `toRead`, or in the range you verified on `releases_url`. Then read the service's configuration at
   **each** location, such as its Compose file or manifest, config files and enabled modules. Skip secret values.
   Finish when you have marked every vulnerability, breaking change and feature worth mentioning as
   “applies”, “doesn't apply” or “couldn't check”.
6. **Save** `description`, `installed`, `latest` and the review together. Preserve `branch` and `notes`.
   Set `checked_at` to today's date even when nothing changed.
   - Refresh `description` in the user's language on **every** check. Keep the sentence about the
     service. If there are newer branches or channels than `latest`, such as Mainline, add the exact
     latest version of each. For example, “The latest mainline release is 1.31.11.” Leave out
     `latest` itself, because the dashboard already shows it.
   - If a version or the review could not be verified, keep the previous values and date, and
     continue with the next service.
7. **Validate and report.** Run `npm --prefix frontend run check` and fix file format problems in scope.
   Report which updates matter and why. Name every service you could not verify and the reason,
   even if its previous file still appears in `finished`.

## File format

Start the ID with a lowercase letter or digit and use only lowercase letters, digits and hyphens, for example `services/home-assistant.md`.
Start the file with a YAML header between two `---` lines. Quote text containing `: ` or ` #`. Dates use `YYYY-MM-DD`.

| Field | What to record |
|---|---|
| `name` | Display name. The only field a draft needs |
| `description` | What the service does and any [branches or channels newer than `latest`](#check-each-service) |
| `releases_url` | Official releases page |
| `check` | A runnable read-only command or exact MCP call and result field. Keep explanations in `notes` |
| `installed` | List each `location` once with its `version` and optional `released_at` |
| `latest` | Stable `version`, plus `released_at` and release `url` when known. Match the installed format, e.g. `3.4.9` without an image suffix |
| `checked_at` | Date of the last complete check |
| `verdict` | Only with a [review](#review). `update_now` for a serious vulnerability or bug affecting this setup, `can_wait` for useful changes without urgency, `skip` if nothing helps this user |
| `branch` | Optional. Only for a pinned branch such as `1.35`. Restricts `latest` to that branch |
| `notes` | Optional YAML list of constraints and dependencies to preserve across reviews |
| `icon` | Optional [image URL](#icons) |

Omit unknown fields. Blank versions and placeholders such as `null`, `~`, `unknown` or `n/a` are invalid.
Keep credentials out of every field.

The dashboard marks a file as incomplete if a required field is missing, the versions differ without
a review, `latest` is outside the pinned `branch`, or an installation is newer than `latest`.

### Review

Write below the YAML header in the user's language. Start with one sentence that helps them decide.
Only include claims supported by the pages you read and the user's configuration. Say whether each
point applies to this setup. Write “if you use X” only when you couldn't check.

Then use these level-two headings and one `- ` per point. Write the headings exactly as shown, in
English or Russian, even if the text is in another language. Omit empty sections.

| Heading | Russian | Contents |
|---|---|---|
| Security | Безопасность | Vulnerabilities and affected setups |
| Breaking | Что сломается | Incompatible changes and required steps |
| Highlights | Полезное | Changes useful to this user |
| Sources | Источники | Required for every review. List every page you read, one plain HTTP(S) URL per bullet, with no spaces or link text |

### Icons

Use a direct SVG or PNG URL that works on white. Open it before saving `icon`. Try these in order,
substituting the service ID or project owner. If none works, omit `icon` and the page shows the first letter.

1. `https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/<id>.svg`
2. `https://cdn.jsdelivr.net/gh/selfhst/icons/svg/<id>.svg`
3. `https://github.com/<owner>.png?size=128`

## Special cases

- **Stable, LTS or Mainline.** If the publisher distinguishes channels, check each one at its official
  source. Without a pinned `branch`, save the Stable channel as `latest`. The CLI picks the highest final
  tag, which can be Mainline. Exclude drafts and prereleases.
- **Your target differs from the CLI's `latest`.** Read the range up to your target on `releases_url`
  instead of `toRead`.
- **Unusual tags.** The CLI skips tags such as `app-2.0` or `2.0-final`. Verify the range on `releases_url`.
  Check the publisher's ordering for build suffixes. The CLI sorts numbered builds like `+k3s2` before `+k3s10`.
- **Backports.** `toRead` skips patches to an older branch published once a newer branch exists.
  When crossing branches, compare the installed branch's patches with the release notes and include
  relevant changes missing from the newer branch.
- **A security fix on the installed branch.** If its latest patch has the same fixes as the target,
  name that exact release in the review after checking its notes. Use `sameBranch` for the oldest
  installation and `latestByBranch` for the others.
- **An installation newer than the target.** Verify the branch before recommending an update.
- **Hosts that need different targets.** Propose a separate file for each. Report the conflict until resolved.
- **Failed lookup.** Inspect `problems` and the service's entry in `reports` even if the command fails.
  Without `--installed`, the CLI uses the saved versions.
