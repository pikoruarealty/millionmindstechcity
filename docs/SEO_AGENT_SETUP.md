# Weekly SEO agent: setup guide

How to switch on the weekly SEO agent for www.millionmindstechcity.in. Every **Wednesday at about 06:00 IST** it reads Google Search Console and website analytics, compares our pages with the ones ranking above them, makes up to five improvements and checks them. A second, independent Claude then checks every line. What it approves can go live by itself; anything it doubts stays open as a pull request (PR) for a person. At the end, a real browser uses the live website like a visitor (pages, menu, pop-up, both forms), a third Claude inspects the pictures and writes a report, and a change that broke the website is taken back.

It runs on GitHub, so it works when your Mac is off. GitHub has many start times on Wednesday, and only the first does the work: starts before 06:00 wait for it, later ones are backups. On other days a check that takes seconds does the week's run only if Wednesday was missed completely.

**How you hear about it.** When a run ends, GitHub emails the person named in `NOTIFY` in the workflow file. The first word says what happened: `LIVE`, `WAITING` (it needs your yes), `NO CHANGE`, `UNDONE`, `FAILED` or `URGENT`. It is a comment on that week's pull request, or an issue when there is none. No email by Wednesday evening means that nothing started: press **Run workflow** (part 6).

**Off switch.** Changes go live by themselves only while the repository variable `SEO_AUTO_PUBLISH` is `on` (part 8). Until then every change waits as a PR.

The agent's rules are in [SEO_AGENT.md](SEO_AGENT.md), the reviewer's in [SEO_REVIEW.md](SEO_REVIEW.md), and its history is in [seo-log.md](seo-log.md).

This guide can be public. Paste keys only into GitHub's secret form or your own Terminal. Never into chat, email, an issue or a file here.

## Who does what

| Part | Who | Needed for |
| --- | --- | --- |
| 1. GitHub setting | Repository owner | Opening PRs |
| 2. Claude token | Holder of the Claude subscription | Running the agent |
| 3. Search Console | Owner of the website in Search Console | Search data |
| 4. Analytics | Analytics administrator | Enquiry data |
| 5. GitHub secrets | Anyone who can push to the repository | Everything |
| 6. First runs | Anyone who can push | |
| 7. Start from the server | Repository owner, and whoever manages the server | Starting on time |
| 8. Automatic publishing | Repository owner | Going live without a person |

Parts 4 and 7 can come later. Without 4 the agent cannot see enquiries; without 7 GitHub's own timer starts it, which can be late or miss a week.

---

## Part 1. GitHub setting (repository owner)

1. Open https://github.com/pikoruarealty/millionmindstechcity/settings/actions
2. Under **Actions permissions**, choose **Allow all actions and reusable workflows** if it is not chosen.
3. Click **Save** in that section.
4. Scroll down to **Workflow permissions**.
5. Leave **Read repository contents and packages permissions** chosen. The workflow asks for more only where it needs it.
6. Tick **Allow GitHub Actions to create and approve pull requests**.
7. Click **Save** in that section.

---

## Part 2. Claude token

Make a new token for this repository. Do not reuse another project's.

1. Open **Terminal** on the Mac.
2. Paste `claude setup-token` and press Enter. If it says "permission denied" or "command not found", paste this line instead:

   ```bash
   "$(ls -d ~/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude | sort -V | tail -1)" setup-token
   ```

3. The browser opens. Sign in to the Claude account that should pay for the runs.
4. Click **Authorize**.
5. Return to Terminal. A long token starting with `sk-ant-oat` is shown.
6. Paste the line below, but **do not press Enter yet**. (Copy it first: copying it later would replace the token you copied.)
7. Press Enter. It waits. Now select the whole token, even if it covers two lines, copy it, and press Enter again. It saves the token without showing it:

   ```bash
   read -s "?Now copy the token, then press Enter." && pbpaste | tr -d ' \n\r' | gh secret set CLAUDE_CODE_OAUTH_TOKEN -R pikoruarealty/millionmindstechcity
   ```

8. Clear the clipboard: `pbcopy < /dev/null`
9. Close the Terminal window.

Each run counts against that subscription's limits. When the token expires, make a new one the same way.

---

## Part 3. Search Console

The agent uses the existing robot login named `gsc-reader`. Do not create a new one.

### 3a. Give the robot access

1. Copy the robot's email (it is not a secret). On the Mac with the key file, paste this in Terminal:

   ```bash
   plutil -extract client_email raw "$(ls ~/.config/*/gsc-key.json | head -1)" | pbcopy
   ```

2. Open https://search.google.com/search-console
3. At the top left, choose **millionmindstechcity.in**. If it is not in the list, this Google account has no access: find out which account added the site.
4. Click **Settings** (bottom left).
5. Click **Users and permissions**.
6. Click **Add user**.
7. Paste the robot's email.
8. Set **Permission** to **Restricted**. That is enough: the agent only reads.
9. Click **Add**.

### 3b. Submit the sitemap

1. In Search Console, click **Sitemaps** on the left.
2. Type `https://www.millionmindstechcity.in/sitemap.xml`
3. Click **Submit**.
4. It should say **Success**. Data can take a few days.

---

## Part 4. Analytics

Use a separate property for this website. Never reuse the ID of another website. The website itself must first be changed to send visits and enquiries; that is a separate change.

### 4a. Make the property

1. Open https://analytics.google.com
2. Click **Admin** (gear, bottom left).
3. Click **Create**, then **Property**.
4. Property name: `Million Minds Tech City`. Time zone: **India**. Currency: **Indian Rupee**.
5. Click **Next**, answer the questions about the business, then click **Create**.
6. Choose **Web**.
7. Website address: `www.millionmindstechcity.in`. Stream name: `Website`.
8. Click **Create and continue**.
9. Copy the **Measurement ID** (starts with `G-`). It is not a secret: the website change needs it.

### 4b. Give the robot read access

1. Copy the robot's email as in part 3a, step 1.
2. In **Admin**, click **Property access management**.
3. Click the blue **+**, then **Add users**.
4. Paste the email.
5. Untick **Notify new users by email**.
6. Tick **Viewer**.
7. Click **Add**.

**If Google says the email does not match a Google Account**, add it through Google's own API page:

1. Open https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1alpha/properties.accessBindings/create
2. In the **Try this method** panel, set **parent** to `properties/` followed by the property ID.
3. In **Request body**, paste this with the robot's email in place of `ROBOT_EMAIL`:

   ```json
   { "user": "ROBOT_EMAIL", "roles": ["predefinedRoles/viewer"] }
   ```

4. Click **Execute**.
5. Sign in with an Analytics administrator's account and allow access.
6. A green **200** means it worked.

### 4c. Copy the property ID

1. In **Admin**, click **Property details**.
2. Copy the **Property ID** at the top right. It is digits only, not the code starting with `G-`.
3. Keep it for part 5.

### 4d. Mark enquiries as a key event (after the first enquiry has been counted)

1. In **Admin**, click **Events** (under "Data display").
2. Find `generate_lead`.
3. Click the star beside it.

---

## Part 5. GitHub secrets

The Claude token was saved in part 2. Paste these lines in Terminal one at a time. Nothing secret is shown. In the second one, replace `123456789` with the digits from part 4c:

```bash
gh secret set GOOGLE_SA_KEY -R pikoruarealty/millionmindstechcity < "$(ls ~/.config/*/gsc-key.json | head -1)"
gh secret set GA4_PROPERTY_ID -R pikoruarealty/millionmindstechcity --body "123456789"
```

To check that they are there (names only): `gh secret list -R pikoruarealty/millionmindstechcity`

| Name | Value |
| --- | --- |
| `CLAUDE_CODE_OAUTH_TOKEN` | The token from part 2 |
| `GOOGLE_SA_KEY` | The robot's whole key file |
| `GA4_PROPERTY_ID` | The digits from part 4c |
| `GSC_SITE_URL` | Not needed. Only if the agent picks the wrong property: `sc-domain:millionmindstechcity.in` or `https://www.millionmindstechcity.in/` |

Never add a Vercel, Supabase, Brevo or 2Factor key here for the agent. It does not need them.

---

## Part 6. First runs

The workflow appears in GitHub only after its own PR is merged into `main`.

1. Open https://github.com/pikoruarealty/millionmindstechcity/actions
2. In the left list, click **SEO agent (weekly)**.
3. Click **Run workflow**.
4. Tick **Only test the data collection**.
5. Click the green **Run workflow** button.
6. When it finishes, open the run, then **Measure and improve**, then the step **Pull Search Console, index status and analytics data**. Each source should say "received". A "note" names what is missing.
7. Repeat steps 2, 3 and 5 without the tick for a full run. It opens a PR if it finds something worth changing.

If a run fails:

| Message | Meaning |
| --- | --- |
| Claude rejected the request | The token is wrong or expired (part 2), or the plan's limit is used up |
| refused to open the pull request | The box in part 1 is not ticked |
| private-numbers FAIL or seo-guard FAIL | The agent broke a rule, and nothing was proposed. Run it again |
| main moved during the run | Someone changed the website meanwhile. The PR waits for a person |
| live-check FAIL | The change was undone automatically. The PR has a comment that says so |
| site-test FAIL | A visitor could not use the live website. A change published in that run was undone. The line below FAIL says what did not work; the run's **pictures** file shows it |

---

## Part 7. Start it from the server

GitHub's own timer can be late or skip a start. A small script on a server that is always on starts the agent on time. It has its own names for everything, so it does not affect any other agent there.

**The key (repository owner's GitHub account):**

1. Open https://github.com/settings/personal-access-tokens/new
2. **Token name**: `Million Minds weekly SEO agent`.
3. **Expiration**: one year. Put the date in the calendar.
4. **Repository access**: **Only select repositories**, then `millionmindstechcity`.
5. **Permissions**: add **Actions** and set it to **Read and write**. Nothing else.
6. Click **Generate token**.
7. Copy it.

**On the server** (after the setup PR is merged):

1. Copy the script to the server as `/opt/millionminds-seo-agent/start-millionminds-seo-agent.sh`.
2. Run:

   ```bash
   sudo bash /opt/millionminds-seo-agent/start-millionminds-seo-agent.sh --install
   ```

3. Paste the key and press Enter. Nothing is shown while pasting.
4. It should say **GOOD**. It also starts one harmless data test on GitHub.

The log is `/var/log/millionminds-seo-agent.log`. A new key replaces the old one with the same command; `--uninstall` removes everything.

---

## Part 8. Automatic publishing (repository owner)

Do this only after a full run has been checked by a person.

**Switch on:**

1. Open https://github.com/pikoruarealty/millionmindstechcity/settings/variables/actions
2. Click **New repository variable**.
3. Name: `SEO_AUTO_PUBLISH`
4. Value: `on`
5. Click **Add variable**.

**Switch off:** open the same page, click the pencil beside `SEO_AUTO_PUBLISH`, type `off`, click **Update variable**.

**Stop the agent completely:** open **Actions**, **SEO agent (weekly)**, the **⋯** menu, then **Disable workflow**.

---

## Reviewing a held PR

1. Read **Summary**, **What to check** and **Risks**. **Independent review** at the end says what a person must decide.
2. Confirm every new fact. **Please check these by eye** lists them.
3. Check that nothing shows real traffic or enquiry figures.
4. Pass **Needs from the team** on to the right people.
5. Click **Merge pull request** only when satisfied. Vercel puts it live within a few minutes.

To undo a merged change, open the merged PR, click **Revert**, then merge the new PR.

## Running it on a Mac

| Command | What it does |
| --- | --- |
| `node scripts/seo-report.mjs` | Pulls fresh data and opens a private report with real figures. Never upload it |
| `node scripts/seo-data-pull.mjs` | Only pulls the data, into a folder Git ignores |
| `node scripts/seo-page-checks.mjs` | Compares rivals and measures phone speed (speed needs Google Chrome) |
| `node scripts/seo-verify.mjs` | Runs the build, crawl and every test in a temporary copy |

To include enquiries, save the property ID in a file named `millionminds-ga4-property-id`, next to `gsc-key.json`.
