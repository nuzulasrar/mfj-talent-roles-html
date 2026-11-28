# MYFutureJobs – Talent & Counselling (single HTML)

The `mfj-talent-roles` React demo packaged as one HTML file, for showcasing.
It has the same screens, roles, permissions and mock data, because it is built from the same source code.

## How to run

1. Get the code:

```bash
git clone https://github.com/nuzulasrar/mfj-talent-roles-html.git
```

2. Open the `mfj-talent-roles-html` folder and double-click `index.html`. It opens in your web browser.

No Node.js, installation, server or internet connection is needed. You can send the file on its own.

- Use an up-to-date browser. It was tested in Chromium, the engine behind Chrome and Edge.
- Page addresses use `#`, for example `index.html#/app/dashboard`.
- Demo data is saved in the browser. To start over, turn on **CRUD & permission guide** in the user menu, then choose **Reset demo data**.

## Updating the demo

`index.html` is generated, so do not edit it by hand.

The React source is not among this repository's current files. To rebuild, you need it in a separate folder, with `npm install` run in it. Then run this from this folder, replacing the path with the source folder:

```bash
node build.mjs ../mfj-talent-roles
```
