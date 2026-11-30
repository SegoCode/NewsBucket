# NewsBucket

<h3 align="center"><img width="600" height="600" src="media/generated-image-2-resized.png"></h3>

<p align="center">
  <a href="#about">About</a> •
  <a href="#features">Features</a> •
  <a href="#quick-start--information">Quick Start & Information</a>
</p>

## About
[![Top language](https://img.shields.io/github/languages/top/segocode/NewsBucket?style=flat-square)](https://github.com/segocode/NewsBucket)
[![Repository size](https://img.shields.io/github/repo-size/segocode/NewsBucket?style=flat-square&label=repo%20size)](https://github.com/segocode/NewsBucket)
[![Commit activity per year](https://img.shields.io/github/commit-activity/y/segocode/NewsBucket?style=flat-square&label=commits)](https://github.com/segocode/NewsBucket/graphs/commit-activity)
[![License: PolyForm Noncommercial + GNU AGPL-3.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%20%2B%20GNU%20AGPL--3.0-blue?style=flat-square)](https://github.com/segocode/NewsBucket/blob/main/LICENSE)
[![Bitcoin BTC](https://img.shields.io/badge/buy_me_a_coffee-BTC-F7931A?style=flat-square&logo=bitcoin&logoColor=white)](https://github.com/SegoCode/SegoCode/discussions/2)

NewsBucket is a vanilla frontend (`code/app/`) shipped as a Telegram Web App and GitHub Pages site, paired with demo feed lists (`code/rss_input/`) and clustered JSON editions (`code/rss_output/`).

## Features

- **Clustered digests.** `code/app/` reads clustered JSON editions from `code/rss_output/`. Two native selects pick topic and language. Stories with more outlets sit higher; yesterday is the previous commit of the same file.

- **Live overlays on the same list.** Japan prepends JMA earthquakes and weather alerts. Tech prepends cloud outages. Finance prepends 20% stock spikes and a Bank of Canada yen rate.

- **Live news and cameras.** On Japan, the chrome opens NHK and nearby street cameras. Location comes from GPS or IP.

- **Demo input & output.** `code/rss_input/` holds example `.txt` feed lists per category, and `code/rss_output/` holds the clustered multi-language JSON editions (`en`, `es`, `jp`).

## Quick Start & Information

### Run locally

```
cd code
pnpm install
pnpm exec playwright install chromium
pnpm run test
```

`pnpm run test` (or `pnpm run test:browser`) launches the Playwright browser harness across all frontend scenes in `code/app/test/`.

### Deploy on GitHub Pages

The frontend lives in `code/app/`. Push changes to `main` and `.github/workflows/deploy-pages.yml` publishes `code/app/` to GitHub Pages.
---
<p align="center"><a href="https://github.com/SegoCode/NewsBucket/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=SegoCode/NewsBucket" />
</a></p>
