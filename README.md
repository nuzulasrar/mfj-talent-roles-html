# MYFutureJobs – Talent & Counselling (single HTML)

The `mfj-talent-roles` React demo packaged as one HTML file, with OB Monitoring and a sample counselling workflow.

## How to run

1. Get the code:

```bash
git clone https://github.com/nuzulasrar/mfj-talent-roles-html.git
```

2. Open the `mfj-talent-roles-html` folder and double-click `index.html`. It opens in your web browser.

No Node.js, installation, server or internet connection is needed. You can send the file on its own.

- Use an up-to-date browser. It was tested in Chromium, the engine behind Chrome and Edge.
- Page addresses use `#`, for example `index.html#/app/dashboard`.
- Demo data is saved in the browser. To start over, open the user menu and choose **Reset demo data**.

## Counselling test flow

1. **Cancel.** Choose **Counselling → Jobseeker (Counselling Test)**. In **My Counselling Case**, cancel the upcoming appointment and enter `Job interview clash`.
2. **Review.** Sign in as **Counsellor — Puan Sharifah binti Alwi**. In **Work Basket**, open **Counselling Test Jobseeker** (`CC-DEMO-TEST`). Open the row marked **Cancellation to review**, check the reason, and click **Mark as reviewed**. The case should stay open and the row should show **Cancellation reviewed**.
3. **Record attendance.** Open each of the three past appointments and choose **Record attendance**. Save **Attended** on one with `Internal QA note` as the session note and `Update your résumé` as the next action plan. Save **DNA with earlier notice** and **DNA without notice** on the other two. Check that the tag matches the option saved, and the no-show count increases only for **DNA without notice**.
4. **Refer to an event.** Beside **Export report**, choose **Refer to event**, select an event, and save. Try selecting the same event again and check for the duplicate warning.
5. **Check what the jobseeker sees.** Sign back in as **Jobseeker (Counselling Test)**. Verify the attendance outcomes, the shared résumé instruction, and the event invitation. Search the dashboard for `Internal QA note` and expect zero matches. Tick the event action and check that its status changes to **Done**.
6. **Check a closed case.** As the counsellor, choose **Close case**, select a required **Final outcome**, and confirm. Check that the outcome appears on the closed case. Reopen its cancelled appointment from **Work Basket → My cases**. Its appointment history and existing actions are read-only. The assigned counsellor can still add a new event referral from the header. The jobseeker can find shared results and referrals under **Closed Cases**.

## Updating the demo

`index.html` is generated, so do not edit it by hand.

The React source is not among this repository's current files. To rebuild, you need it in a separate folder, with `npm install` run in it. Then run this from this folder, replacing the path with the source folder:

```bash
node build.mjs ../mfj-talent-roles
```

The standalone workflow code is in `ob-monitoring/` and `counselling/`. To refresh the embedded workflow source, styles and layout adjustments without the React project, run:

```bash
node build.mjs --standalone
```
