# Zeus Ajor: AI handoff

**For:** any AI or developer continuing this project.
**Written:** 23 December 2026, by Claude, after building the first version.

Read this file first. Then read `PROJECT.md` for the full background and `README.md` to run the app.

## 1. What Zeus is

Zeus Ajor is a Nigerian rotating savings community run on WhatsApp by Daniel (Derik Labs), with Hera as admin. Members pay a fixed amount. Each round, one numbered slot collects the full payout, until every slot has collected. Everyone keeps paying until the end, including those who have already collected.

The app replaces the roster that admins retype by hand. WhatsApp stays the place for chat. **The app only records money. It never holds or moves it.**

## 2. Where things stand

**Done**
- Logo chosen: the "Coin Z", a white Z with a coin in the middle on a green square. Files are in `brand`.
- Website and app design.
- Working server and website, first version.
- Tests of the main flow with made-up members: joining, paying, confirming, debts, cash-out, next round, replacement, date change and reversal.

**Added on 28 December 2026**
- The website and app moved from Vite to **Next.js**, in the `web` folder. Express is still the server. `Frontend` is the old Vite version and can be deleted.
- Green 3D look, icons in the phone's bottom bar, live 3D circle, coins, podium and a cash-out celebration, all using real data.
- People can ask to join on the website or in the app. An admin approves each request.
- **Installable app, same idea as cds-pass.** Anyone can look around the website. On a phone, signing in asks for the app first. Asking for a slot doesn't (changed 1 January 2027). Laptops use the browser, so admins are not blocked. The check is off during `npm run dev`. It is a screen in the browser, not a security rule: the server does not know if the app is installed.
- **Public record** of total cash-outs. It adds real payouts in the app to past ajors that the super admin types in on the Today page. Nothing shows until there is a real amount. Never fill it with made-up numbers.
- More animation: opening screen, counting numbers, sections that slide in, live podium on the website.
- `prototype-app` makes `zeus-prototype.html`: the real screens from `web/src` with a pretend server and made-up members. Its README says how to build it.
- `prototype` is an older, separate demo with sample data, live at https://prototype-chi-cyan.vercel.app. It is not connected to the server.

**Added on 31 December 2026** (on Daniel's computer. Check git to see if it has been pushed)
- **Notifications** on phones, even when the app is closed. The installed app asks with its own card first, then the phone's question. "Not now" asks again after 3 days, and Alerts has a button too.
- **Tell everyone** about a new ajor, when creating it or later from its page. At most once in 12 hours. Also a ready WhatsApp post.
- **Members without the app:** added with a phone number and no code. Admins add their payments, and a WhatsApp link opens a ready update for them. **New code** moves them to the app later.
- **Late fees are kept apart from rounds**, so a fee never makes a paid round look unpaid.
- **A debt taken from a cash-out** no longer marks every later round late.
- **Confirming** a receipt asks for the time the bank shows. The same receipt file is refused twice in one ajor, and look-alike payments show a warning.

**Added on 1 January 2027**
- **Payment reminders** (`Backend/utils/reminders.js`): the day before a round closes, on the day, and once after 6 PM, between 8 AM and 9 PM. Only people who still owe, and not those with a receipt waiting. They need a timer on the hosting, see step 7 in `DEPLOY.md`. Without it, no reminders go out.
- **Undo a cash-out:** super admin only, and only until the next round starts. It adds `payout_undone` and `deduction_undone` entries. A cash-out recorded again gets a `take` number, which is part of the ledger's unique rule.
- **Remove a member:** refused while they hold a slot in an unfinished ajor or have a payment waiting. Adding the same number again brings the account back.
- **People ask for a slot without installing.** They install after an admin approves.
- Home page: slot planner, app screens, questions. Our own dropdown (`Picker.tsx`) replaces every browser dropdown.

**Hosting (changed 31 December 2026):** Vercel is no longer used for the website. `npm run pack` in `web` makes `zeus-website.zip` (plain files) for cPanel hosting at https://zeusajor.name.ng. `web/public/api/index.php` passes /api to the server on Cloud Run. There is no Next server online, so no server-side pages, rewrites or new dynamic folders: use `?id=` like `/admin/groups/view/?id=`. On 1 January the address did not open yet, and nothing since 29 December had been pushed. Check with Daniel. Send members only that address, because an installed app and its notifications stay tied to it. On 31 December it had no open ajor.

**Not done**
- Notifications have been tested with a stand-in for Google's and Apple's servers, not on a real Android or iPhone.
- The code is on GitHub (danieldaudu65/zeus). `DEPLOY.md` has the hosting steps.
- Installing has been checked with Chrome's own install test, not on a real Android or iPhone.
- Not built: automatic late fees, gifts, badges, trust levels, pairing and Oblee plans.

## 3. The code

The structure and folder names follow Daniel's other project, blockhub. The spellings `confiq` and `middlewave` are deliberate, so keep them.

| Part | Built with |
|---|---|
| `Backend` | Express 5, Mongoose 9, MongoDB, plain JavaScript (`require`) |
| `web` | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, three.js |

| File | What it does |
|---|---|
| `Backend/utils/ajor.js` | The ajor rules: dates, balances, points, WhatsApp roster. No database code |
| `Backend/utils/money.js` | Every action that changes money, each inside one database transaction |
| `Backend/utils/groupView.js` | Loads an ajor with every slot's balance, and the leaderboard |
| `Backend/models/ledger.js` | The official money record |
| `Backend/middlewave/auth.js` | Login check and admin check |
| `Backend/scripts/createAdmin.js` | Makes the first super admin |
| `Backend/scripts/createAjors.js` | Creates the January 2027 ajors (`npm run create-ajors`). Skips any already there, tells nobody |
| `Backend/utils/groupPlan.js` | Creating and editing an ajor. After the start only its name can change |
| `web/src/components/RoleSwitch.tsx` | Lets an admin move between the Admin and Member sides with one account |
| `Backend/tests/ajor.test.js` | Tests for the ajor rules |
| `Backend/utils/joining.js` | Asking to join, approving, who may ask for which slot, and adding a whole list of people who already had slots |
| `web/src/lib/people.ts`, `components/AddPeople.tsx` | Reads a pasted WhatsApp list and sends each person their code |
| `web/next.config.ts` | Passes every `/api` call on to the Express server |
| `web/src/app` | One folder per page: website, `sign-in`, `app` for members, `admin` |
| `web/src/lib/install.ts`, `components/InstallGate.tsx` | Decides who must install, and shows the steps for Android, iPhone and WhatsApp's browser |
| `web/public/sw.js` | Offline page and faster opening. Never keeps `/api` data |
| `web/src/components/JoinSection.tsx` | Packages and the join form, on the website and on `/join` |
| `Backend/utils/tell.js`, `messages.js`, `web/src/app/admin/messages` | Notifications outside money changes, alerts for admins, and messages an admin writes |
| `Backend/utils/profile.js`, `web/src/components/Profile.tsx`, `web/src/lib/faces.ts` | A member's own record, badges and profile icon. The server keeps only the icon's name and checks that locked ones were won |
| `web/src/components/Guide.tsx` | How to use Zeus, in the app and at `/guide`. Update it when a screen changes |
| `Backend/utils/push.js` | Sends notifications after the money is saved. Its keys are made once and kept in the database (`push_keys`). Never delete them, or every phone stops getting notifications |
| `Backend/utils/announce.js` | Tells everyone about a new ajor |
| `Backend/utils/duplicates.js` | Finds payments that look the same |
| `Backend/tests/flow.test.js` | A whole ajor through the real server. Needs its own test database, which it wipes |
| `web/src/lib/push.ts`, `components/PushAsk.tsx` | Turning notifications on |
| `Backend/utils/record.js` | Adds up the public record |
| `web/src/three/dice.js` | Dice sound when the circle is rolled, made in code, with its on and off button |
| `web/src/three/stage.js` | The live 3D: circle, coins, podium and their animations |
| `web/src/components/Stage.tsx` | Puts the 3D on a page, with a still picture if 3D can't load |
| `GET /public/packages` (`currentGroups` in `joining.js`) | Every unfinished ajor for the website: terms, dates, free slots. Never names, phones or payments. The website has no list of its own |
| `web/src/app/globals.css` | Colours, raised buttons and small animations |

**Server addresses**

| Start of address | Who can use it |
|---|---|
| `/public` | Anyone |
| `/push` | Anyone. Links a phone to whoever is signed in on it |
| `/auth` | Sign in, first-time setup, sign out, current user |
| `/member` | Signed-in members, for their own ajors only |
| `/admin_members`, `/admin_groups`, `/admin_payments`, `/admin_requests` | Admins |

**Roles:** `member`, `admin` (Hera) and `super_admin` (Daniel).

**Website addresses:** `/`, `/sign-in`, `/app` for members and `/admin` for admins.

## 4. Run and check

The steps are in `README.md`. In short: fill in `Backend/.env`, run `npm install` in both folders, run `npm run create-admin` once, then `npm run dev` in both.

After any change:

```
cd Backend
npm test

cd ..\web
npm run build
```

`npm test` covers the ajor rules only. For the full payment flow, set `TEST_MONGODB_URI` to an empty database whose name ends in `_test` and run `npm run test:flow`. **It wipes that database**, so never point it at the real one.

MongoDB must support transactions. Atlas does. A local MongoDB must run as a replica set.

## 5. Rules that must not be broken

1. **Money is whole kobo.** ₦550 is stored as `55000`. Never store decimals.
2. **Never edit or delete a ledger entry.** Fix a mistake with a reversal.
3. **Every money change goes through `utils/money.js`**, inside its transaction. This is what stops two taps counting twice.
4. **Balances and points are calculated on the server** from the ledger and confirmed payments. Don't store a balance.
5. **A payment clears old debt first**, then this round, then late fees, then becomes credit.
6. **Round 4 is the round in which slot 4 cashes out.** There is no separate round record.
7. **The deadline is 6 PM Lagos time** on cash-out day. On-time is judged by when the money was sent, not when an admin confirmed it.
8. **Points reward paying on time, never paying more.** There is one leaderboard for everyone (`Backend/utils/rank.js`): points from every ajor add up, but two slots in the same ajor are averaged. The 10 points of a round build up with each payment, from before the ajor starts, but money for later rounds earns nothing until that round opens.
9. **Members never see what others owe.** They see names and paid, part paid or not yet.
10. **A receipt image is not proof.** An admin checks the bank first.
11. **Don't store NINs, IDs or home addresses.** Store only that a member is verified, by whom and when.
12. **Never write "guaranteed", "investment" or "returns"** in the app or in posts.
13. **Nobody gets a slot without an admin.** New people may ask for slot 7 or later, and members who finished an ajor with no old debt for slot 4 or later. Slots 1 to 3 are only given out by an admin.
14. **Phones only call the website's own `/api`.** Don't call the server directly from the browser, or sign-in breaks on iPhones.
15. **Never put `.env`, account numbers or member details** in code, documents or chat.

**Check a change to balances against this real case:** ₦25,000 split over two slots of the ₦550 daily ajor must show `🔟🔟2️⃣ + 400` on each slot.

## 6. Choices made, and why

| Choice | Reason |
|---|---|
| One-time code sent by an admin on WhatsApp, then a 6-digit PIN | SMS codes need a paid service |
| Receipts stored in MongoDB | Only the member and admins can open them |
| No pause button | The next round starts only when an admin presses it, so waiting is the pause |
| Mongoose 9, not 8 as in blockhub | Version 8 had critical security warnings on 23 Dec 2026 |
| No nodemon | Node's own `--watch` does the same job |
| Generous limit on sign-in attempts per internet address | Many Nigerian phones share one address. Each account locks after 5 wrong PINs |

## 7. Waiting for Daniel's answer

Don't treat these as decided. The app uses the "for now" answer.

| Question | For now |
|---|---|
| Is a debt taken from the payout, or is the payout delayed? | Taken from the payout |
| Can members see each other's names and paid status? | Yes |
| Is the ₦1,000 late fee automatic? | No, an admin adds it |
| May the website show the total a member pays beside the payout? | Yes, without calling the difference a fee |
| What gifts do the top 3 get, and from what budget? | No gifts yet |
| Which January ajor is the pilot? | One ₦550 daily group is suggested |

More questions are in `PROJECT.md`, sections 11 and 22.

## 8. What to do next, in order

1. Get it running on Daniel's computer with a **new** database, separate from blockhub's.
2. Have Daniel and Hera try a full ajor with made-up members, then fix what confuses them.
3. Get Daniel's answers to section 7.
4. Add a way to undo a cash-out recorded by mistake.
5. Turn on database backups before real members use it.
6. Pilot one ₦550 group beside WhatsApp for two rounds. Both records must match.
7. Add automatic payment reminders, then gifts.

**Keep in view**
- Zeus Oblee pays out on 25 December 2026. It is not in the app.
- January starts on WhatsApp as usual. The app must not delay it.
- A lawyer should advise on pooled savings and member data before launch.
- Someone who collects early can stop paying. Slot 1 of the ₦550 ajor collects ₦50,000 with ₦49,500 still to pay.

## 9. Working with Daniel

- He writes quickly, with typos. Work out what he means, and ask only when a wrong guess would cost something.
- He prefers seeing something real over long plans. Use short, simple English.
- Say honestly what was tested and what wasn't.
- Ask before deleting anything, touching blockhub, or putting anything online.

## 10. Look and feel

- **Font:** Red Hat Display
- **Colours:** deep green `#04260f`, forest `#06351d`, panel `#0b5f2b`, logo green `#1fa64a`, button green `#35d46a`, glow `#d8ff5e`, light `#e3f5e9`. No blue
- Large numbers and few words. Member screens are dark green, admin screens are white.
- No zooming on phones, as Daniel asked. Text boxes stay at 17px or larger, or iPhones zoom in.

## 11. Message to paste into another AI

> You are continuing the Zeus Ajor project in this folder. Read AI-HANDOFF.md first, then PROJECT.md and README.md. Follow the rules in section 5 of AI-HANDOFF.md. Before changing anything, tell me in a few simple sentences what the project is, what already works, and what you think we should do next.

## 12. Keep this file current

After each piece of work, update sections 2, 7 and 8, and add a line here.

| Date | What changed |
|---|---|
| 23 Dec 2026 | First version of the server, website, logo files and documents |
| 28 Dec 2026 | Green 3D design, demo on Vercel, move to Next.js, joining, live 3D in the real app |
| 31 Dec 2026 | Notifications, telling everyone about a new ajor, members without the app, and four payment fixes |
| 28 Dec 2026 | Chosen hosting: server on Google Cloud Run in its own project, sharing cds-pass's billing account; database stays on MongoDB Atlas; website on Vercel. Added `Backend/Dockerfile`. Not deployed yet |
