# Zeus Ajor

Website and app for running the ajor. `PROJECT.md` has the full background, decisions and what is next.

- `Backend` is the Express server, with MongoDB
- `web` is the Next.js website and app
- `brand` has the final logo files
- `prototype` is the demo with sample data, live online

## Run it on your computer

You need Node 20.9 or newer.

**1. Server**

```
cd C:\projects\zeus\Backend
npm install
npm run dev
```

The first time only: copy `.env.example` to `.env`, fill in `MONGODB_URI`, `JWT_SECRET` and the payment account, then run `npm run create-admin -- "Daniel" 0803xxxxxxx`. It prints your one-time code. Use a **new database** for Zeus, not blockhub's.

**2. Website and app**, in a second terminal

```
cd C:\projects\zeus\web
npm install
npm run dev
```

Open http://localhost:3000. Choose **Sign in**, then **First time here**, and enter your phone, the code and a new PIN.

## First ajor

1. **Ajors:** create the ajor. Its open slots show on the website at once.
2. **Today:** approve people who ask to join, and send them the message it creates. You can also add people yourself in **Members** and give out slots in the ajor.
3. Press **Start ajor** when every slot is filled.
4. **Today:** check each receipt against the bank, then confirm.
5. On cash-out day, send the money from your bank, then press **Record cash-out**.
6. Press **Start next round**. Waiting before you press it is how you pause an ajor.

## Going live

Follow `DEPLOY.md`. It covers GitHub, MongoDB Atlas, Google Cloud Run and the website hosting (cPanel), step by step.

## Test the money rules

```
cd Backend
npm test
```
