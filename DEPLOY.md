# Put Zeus Ajor online

Do the steps in this order. After that, every `git push` updates the server by itself. The website is uploaded to the hosting when it changes.

| Part | Where | Folder |
|---|---|---|
| Records | MongoDB Atlas | |
| Server | Google Cloud Run | `Backend` |
| Website and app | cPanel hosting, `zeusajor.name.ng` | `web` |

Never put passwords, the database address or the `.env` file in GitHub, WhatsApp or an AI chat.

## 1. GitHub

1. On GitHub, create a new **private** repository called `zeus`. Leave it empty.
2. In a terminal:

```
cd C:\projects\zeus
git init -b main
git add .
git status
```

3. Look at the list. `Backend/.env` must **not** be there. `Backend/.env.example` is fine.

```
git commit -m "Zeus Ajor first version"
git remote add origin https://github.com/danieldaudu65/zeus.git
git push -u origin main
```

## 2. MongoDB Atlas

1. **Database Access:** make a new user only for live Zeus, with a long password.
2. **Network Access:** allow `0.0.0.0/0`. Cloud Run doesn't have one fixed address, so the password is what protects the database.
3. Copy the connection string and put `/zeus_live` as the database name, before the `?`:

```
mongodb+srv://USER:PASSWORD@YOUR-CLUSTER.mongodb.net/zeus_live?retryWrites=true&w=majority
```

Your computer keeps using its own test database, so tests never mix with real members.

## 3. Google Cloud Run

1. Open https://console.cloud.google.com and create a **new project** called `zeus-ajor`. Choose the **same billing account** as cds-pass.
2. Open **Cloud Run**, then **Deploy container**, then **Service**.
3. Choose **Continuously deploy from a repository**, then **Set up with Cloud Build**. Connect GitHub and pick `danieldaudu65/zeus`.
4. Branch: `^main$`. Build type: **Dockerfile**. Source location: `/Backend/Dockerfile`. Save.
5. Settings:

| Setting | Value |
|---|---|
| Service name | `zeus-api` |
| Region | `europe-west1` |
| Authentication | Allow public access |
| Billing | Request-based |
| Minimum instances | 0 |
| Maximum instances | 3 |
| Memory and CPU | 512 MiB, 1 CPU |

6. Under **Containers**, then **Variables & Secrets**, add:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `2` |
| `MONGODB_URI` | the address from step 2 |
| `JWT_SECRET` | a new long random text, see below |
| `PAY_BANK` | the bank name |
| `PAY_ACCOUNT_NAME` | the account name |
| `PAY_ACCOUNT_NUMBER` | the account number |
| `EXTRA_CORS_ORIGINS` | not needed, step 5 covers it |

Don't add `PORT`. To make the random text, run this on your computer:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

7. Press **Create** and wait for the green tick.
8. Open the service address with `/health` at the end. You should see `"success":true,"database":true`.

If the build fails, open **Cloud Build**, then **History**. If the service doesn't start, open the service and read **Logs**.

## 4. Website hosting (cPanel)

The website is plain files, plus one small PHP file that passes `/api` calls to the server. The hosting needs **PHP 8.1 or newer** with **curl**, and free SSL. It doesn't need Node.js.

1. Add `zeusajor.name.ng` to the hosting account under **Domains**, and note its folder (**Document Root**).
2. Where the domain was bought, set the nameservers to the ones the hosting company gives.
3. On your computer, make the upload file:

```
cd C:\projects\zeus\web
npm install
npm run pack
```

4. In cPanel, open **File Manager**, then **Settings**, and tick **Show Hidden Files**. Open the domain's folder and upload `C:\projects\zeus\zeus-website.zip`. Extract it there, then delete the zip. `index.html`, `.htaccess` and the `api` folder must sit directly in the domain's folder.
5. In **MultiPHP Manager**, choose PHP 8.1 or newer for the domain.
6. In **SSL/TLS Status**, run **AutoSSL**. The site only opens with https.
7. Open `https://zeusajor.name.ng/api/health`. You should see `"success":true,"database":true`.

If the server ever moves, change its address in `web/public/api/index.php`, pack and upload again.

## 5. Connect the two

Add the website address to the `live` list in `Backend/confiq/origins.js`, without `/` at the end, then push. `zeusajor.name.ng` is already there.

Until this is done, the website opens but signing in is refused.

## 6. Your live admin login

In PowerShell on your computer, with the live database address:

```
cd C:\projects\zeus\Backend
$env:MONGODB_URI="PASTE THE LIVE ADDRESS HERE"
npm run create-admin -- "Daniel" 0803xxxxxxx
```

It prints a one-time code. Open the live website, choose **Sign in**, then **First time here**, and set your PIN. Close that terminal afterwards, so your computer goes back to the test database.

To add the January ajors in one go, run `npm run create-ajors` in the same window, before you close it. It skips any that are already there and notifies nobody.

## 7. Turn on payment reminders

Reminders need a timer on the hosting. Without it, none go out.

1. In cPanel, open **Cron Jobs**.
2. Under **Common Settings**, choose **Twice Per Hour**.
3. Paste this as the command, then press **Add New Cron Job**:

```
curl -s https://zeusajor.name.ng/api/reminders > /dev/null 2>&1
```

To check it, open `https://zeusajor.name.ng/api/reminders`. You should see `"success":true`. Opening it again never sends the same reminder twice.

Members are reminded the day before a round closes, on the day, and once after 6 PM if they still owe. Nothing is sent before 8 AM or after 9 PM.

## 8. Before real members

- [ ] Run a full test ajor on the live site with made-up members, on an iPhone and an Android phone.
- [ ] Turn on backups in Atlas. Check that your plan includes them.
- [ ] Set a small budget alert in Google Cloud under **Billing**, then **Budgets & alerts**.
- [ ] Check in **Billing**, then **Credits**, that your credit covers Cloud Run and Cloud Build, and when it ends.
- [ ] Get legal advice on collecting pooled savings and keeping members' data.

## After that

```
git add .
git commit -m "what changed"
git push
```

The **Actions** tab on GitHub shows if the push is healthy: a green tick is good, a red X means something broke. It only checks. It does not stop a broken push from going live.

The server updates in a few minutes. Run `npm test` in `Backend` first, because a push goes straight to the live server.

If anything in `web` changed, also run `npm run pack` in `web` and upload the new `zeus-website.zip` as in step 4, after the server has updated.
