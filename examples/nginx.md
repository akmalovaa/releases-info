---
name: NGINX
description: Public HTTPS reverse proxy. The latest mainline release is 1.31.11.
icon: https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/nginx.svg
releases_url: https://nginx.org/en/CHANGES-1.30
branch: 1.30
check: ssh edge-01 nginx -v
installed:
  - location: edge-01
    version: 1.30.8
    released_at: 2026-11-23
latest:
  version: 1.30.9
  released_at: 2026-12-09
  url: https://nginx.org/en/CHANGES-1.30
verdict: update_now
checked_at: 2026-12-30
---

Update NGINX on edge-01 today. This proxy uses TLS 1.3 and HTTP keepalive.

## Security

- CVE-2026-141128 allows an unauthenticated client to crash a worker process in NGINX 1.30.8.
- The fix is available in 1.30.9 (stable) and 1.31.11 (mainline).
- The other five vulnerabilities fixed in 1.30.9 need subrequests, HTTP/3 with OCSP, the mp4 module, `underscores_in_headers`, or variables in `root` or `alias`. This proxy uses none of them.

## Sources

- https://nginx.org/en/CHANGES-1.30
- https://nginx.org/en/security_advisories.html
- https://my.f5.com/manage/s/article/K000163953
