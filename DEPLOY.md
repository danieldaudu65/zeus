# Put Zeus Ajor online

Do the steps in this order. After that, every `git push` updates the server and the website by itself.

| Part | Where | Folder |
|---|---|---|
| Records | MongoDB Atlas | |
| Server | Google Cloud Run | `Backend` |
| Website and app | Vercel | `web` |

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
| `EXTRA_CORS_ORIGINS` | leave this out for now, it comes in step 5 |

Don't add `PORT`. To make the random text, run this on your computer:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

7. Press **Create** and wait for the green tick.
8. Open the service address with `/health` at the end. You should see `"success":true,"database":true`.

If the build fails, open **Cloud Build**, then **History**. If the service doesn't start, open the service and read **Logs**.

## 4. Vercel

1. **Add New**, then **Project**. Import `danieldaudu65/zeus`. This is a new project, separate from the prototype.
2. **Root Directory:** `web`. Vercel finds Next.js by itself.
3. Under **Environment Variables**, add:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_WHATSAPP` | the admin number such as `2348030000000`. It turns on the "Message us on WhatsApp" button |

4. Press **Deploy** and copy the website address.

The live server address is already in `web/next.config.ts`. If the server ever moves, change it there and push.

## 5. Connect the two

In Cloud Run, open `zeus-api`, then **Edit & deploy new revision**. Add `EXTRA_CORS_ORIGINS` with the website address, such as `https://zeus-ajor.vercel.app`, without `/` at the end. Separate several addresses with commas.

Until this is done, the website opens but signing in is refused.

## 6. Your live admin login

In PowerShell on your computer, with the live database address:

```
cd C:\projects\zeus\Backend
$env:MONGODB_URI="PASTE THE LIVE ADDRESS HERE"
npm run create-admin -- "Daniel" 0803xxxxxxx
```

It prints a one-time code. Open the live website, choose **Sign in**, then **First time here**, and set your PIN. Close that terminal afterwards, so your computer goes back to the test database.

## 7. Before real members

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

The server and website update in a few minutes. Run `npm test` in `Backend` and `npm run build` in `web` first, because a push goes straight to the live site.
