const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const { Pool } = require("pg");

loadEnvFile();

const PORT = Number(process.env.PORT) || 10000;
const ROOT = __dirname;
const PI_API_BASE = "https://api.minepi.com/v2";
const PI_PRODUCTION_VALIDATION_HOSTS = new Set(["fourhz-1.onrender.com"]);
const PI_PRODUCTION_VALIDATION_KEY =
  "c606a5518774142b0d6030258a7d66bab01ebaaba10acf297158884dde1d1e2a8a2eb43c50e3f203c082275006f96a9403f243d6c894949d209c22bddd9a1afe";
const FALLBACK_PI_USD = 0.0544;
const PRIZE_USD = 1.17;
const HOUR_BONUS_USD = 1;
const BET_USD = 1;
const GAME_FEE_USD = 0.013;
const MONTHLY_FEE_KRW = 300000;
const LEDGER_FEE_KRW = 270000;
const FALLBACK_USD_KRW = 1335.4;
const WWC_TOTAL_SUPPLY = 314159000;
const WWC_START_PRICE_USD = 1;
const WWC_PRICE_ISSUE_UNIT = 100;
const DEFAULT_COMPANIES = [
  { id: "hanbit", name: "한빛로보틱스" },
  { id: "nebal", name: "네발로보" },
  { id: "ares", name: "아레스모빌" },
  { id: "skyon", name: "스카이온드론" },
  { id: "mecha", name: "메카워크스" },
  { id: "careo", name: "케어오" },
];
const MOCK_ROBOT_IDS = ["h1", "d1", "w1", "s1", "m1", "c1"];

const pool = createPool();
const app = express();
let rates = { usdKrw: FALLBACK_USD_KRW, fetchedAt: 0 };
let piRates = { piUsd: FALLBACK_PI_USD, fetchedAt: 0 };

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://sdk.minepi.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://socialchain.app https://open.er-api.com https://api.coingecko.com",
  "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

app.use((req, res, next) => {
  res.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  res.removeHeader("X-Frame-Options");
  next();
});

app.use(express.json({ limit: "8mb" }));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, db: "postgres", client: "heidisql" });
  } catch (error) {
    res.status(503).json({ ok: false, error: "database_unavailable" });
  }
});

app.get("/api/bootstrap", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    res.json(await bootstrapPayload(user));
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/rankings", async (_req, res) => {
  try {
    await settleHourBonuses(pool);
    res.json({ db: true, successRecords: await readSuccessRecords() });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/login", async (req, res) => {
  const body = req.body || {};
  const role = body.role === "company" ? "company" : "member";
  const identity = text(body.identity, 80);
  const phone = String(body.phone || "").replace(/\D/g, "");
  if (!identity || !/^\d{6,15}$/.test(phone)) {
    return res.status(400).json({ error: "invalid_login" });
  }

  try {
    const result = await pool.query(
      `SELECT * FROM users
       WHERE role = $1
         AND phone = $2
         AND (
           pi_id = $3
           OR name = $3
           OR LOWER(email) = LOWER($3)
         )
       LIMIT 1`,
      [role, phone, identity]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: "login_failed" });
    }
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, user.id]);
    const payload = await bootstrapPayload(user);
    payload.token = token;
    res.json(payload);
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/pi-login", async (req, res) => {
  const accessToken = String((req.body && req.body.accessToken) || "").trim();
  if (!accessToken) {
    return res.status(400).json({ error: "invalid_pi_login" });
  }

  try {
    const piUser = await verifyPiAccessToken(accessToken);
    const user = await findOrCreatePiUser(piUser);
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, user.id]);
    const payload = await bootstrapPayload(user);
    payload.token = token;
    payload.piSessionToken = token;
    payload.piUser = piUser;
    res.json(payload);
  } catch (error) {
    if (error && error.status === 401) {
      return res.status(401).json({ error: "pi_login_failed" });
    }
    sendError(res, error);
  }
});

app.post("/api/signup", async (req, res) => {
  const body = req.body || {};
  const role = body.role === "company" ? "company" : "member";
  const name = text(body.name, role === "company" ? 24 : 80);
  const email = text(body.email, 120).toLowerCase();
  const password = String(body.password || "");
  const phone = String(body.phone || "").replace(/\D/g, "");
  const walletAddress = text(body.walletAddress, 80);
  const homepage = role === "company" ? text(body.homepage, 120) : "";
  const kybId = role === "company" ? text(body.kybId, 80) : "";
  if (!name || !/^\d{6,15}$/.test(phone) || !walletAddress) {
    return res.status(400).json({ error: "invalid_signup" });
  }
  if (email && password.length < 4) {
    return res.status(400).json({ error: "invalid_signup" });
  }
  if (role === "company" && (!homepage || !kybId)) {
    return res.status(400).json({ error: "invalid_signup" });
  }
  if (body.privacyConsent !== true) {
    return res.status(400).json({ error: "privacy_required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = email
      ? await client.query("SELECT * FROM users WHERE email = $1", [email])
      : role === "company"
        ? await client.query("SELECT * FROM users WHERE role = 'company' AND name = $1", [name])
        : await client.query("SELECT * FROM users WHERE role = 'member' AND pi_id = $1", [name]);
    let user;
    if (existing.rows[0]) {
      if (password && !verifyPassword(password, existing.rows[0].password_hash)) {
        await client.query("ROLLBACK");
        return res.status(401).json({ error: "bad_password" });
      }
      const updated = await client.query(
        `UPDATE users
         SET role = $2, pi_id = $3, name = $4, phone = $5, country = $6, dial = $7,
             lang = $8, wallet_address = $9, coin = $10, homepage = $11, privacy_consent = TRUE
         WHERE id = $1
         RETURNING *`,
        [
          existing.rows[0].id,
          role,
          role === "company" ? kybId : name,
          name,
          phone,
          text(body.country, 8) || "KR",
          text(body.dial, 8) || "+82",
          text(body.lang, 8) || "ko",
          walletAddress,
          role === "company" ? "Pi" : "WWC",
          homepage,
        ]
      );
      user = updated.rows[0];
    } else {
      const inserted = await client.query(
        `INSERT INTO users (
           id, role, pi_id, name, email, password_hash, phone, country, dial, lang, wallet_address, coin, homepage, privacy_consent
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, TRUE)
         RETURNING *`,
        [
          crypto.randomUUID(),
          role,
          role === "company" ? kybId : name,
          name,
          email || role + "." + phone + "@signup.local",
          hashPassword(password || crypto.randomBytes(12).toString("hex")),
          phone,
          text(body.country, 8) || "KR",
          text(body.dial, 8) || "+82",
          text(body.lang, 8) || "ko",
          walletAddress,
          role === "company" ? "Pi" : "WWC",
          homepage,
        ]
      );
      user = inserted.rows[0];
    }
    if (role === "company") {
      const existingCompany = await client.query("SELECT * FROM companies WHERE name = $1", [name]);
      if (existingCompany.rows[0]) {
        await client.query("UPDATE companies SET homepage = $1 WHERE id = $2", [homepage, existingCompany.rows[0].id]);
      } else {
        await client.query(
          `INSERT INTO companies (id, name, short, color, homepage, custom)
           VALUES ($1, $2, $3, $4, $5, TRUE)`,
          ["custom-" + Date.now(), name, name.slice(0, 8).toUpperCase(), "#1f6feb", homepage]
        );
      }
    }
    const token = crypto.randomBytes(32).toString("hex");
    await client.query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, user.id]);
    await client.query("COMMIT");
    const payload = await bootstrapPayload(user);
    payload.token = token;
    res.json(payload);
  } catch (error) {
    await client.query("ROLLBACK");
    sendError(res, error);
  } finally {
    client.release();
  }
});

app.post("/api/robots", async (req, res) => {
  const body = req.body || {};
  const companyName = text(body.company, 24);
  const model = text(body.name, 24);
  const type = text(body.type, 20) || "human";
  const color = /^#[0-9a-fA-F]{6}$/.test(body.color || "") ? body.color : "#1f6feb";
  const promoImages = promoImagesFromBody(body);
  const imageUrl = promoImages[0] || "";
  const homepage = normalizePiAppAddress(body.homepage);
  if (homepage === null) {
    return res.status(400).json({ error: "invalid_pi_app" });
  }
  if (!companyName || !model || !imageUrl.startsWith("data:image/")) {
    return res.status(400).json({ error: "invalid_robot" });
  }
  if (!(await companyHasPaidSubscription(companyName))) {
    return res.status(403).json({ error: "subscription_required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let company = (await client.query("SELECT * FROM companies WHERE name = $1", [companyName])).rows[0];
    if (!company) {
      const inserted = await client.query(
        `INSERT INTO companies (id, name, short, color, homepage, custom)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING *`,
        ["custom-" + Date.now(), companyName, companyName.slice(0, 8).toUpperCase(), color, homepage]
      );
      company = inserted.rows[0];
    } else if (homepage) {
      await client.query("UPDATE companies SET homepage = $1 WHERE id = $2", [homepage, company.id]);
      company.homepage = homepage;
    }
    const robotId = await placeRegisteredRobot(client, {
      name: model,
      type,
      companyId: company.id,
      color,
      imageUrl,
      promoImages,
    });
    await client.query("COMMIT");
    const user = await userFromRequest(req);
    const payload = await bootstrapPayload(user);
    payload.selectedRobotId = robotId;
    res.json(payload);
  } catch (error) {
    await client.query("ROLLBACK");
    sendError(res, error);
  } finally {
    client.release();
  }
});

app.post("/api/payments/approve", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: "login_required" });
    const paymentId = text(req.body && req.body.paymentId, 120);
    const companyName = text(req.body && req.body.company, 24);
    const feature = text(req.body && req.body.feature, 40) || "subscription";
    if (!paymentId || feature !== "subscription" || !companyName) {
      return res.status(400).json({ error: "invalid_payment" });
    }
    const payment = await getPiPayment(paymentId);
    await assertSubscriptionPayment(payment, companyName);
    await savePiPayment({
      paymentId: paymentId,
      userId: user.id,
      direction: "user_to_app",
      feature: "subscription",
      amount: Number(payment.amount),
      company: companyName,
      status: "approved_pending",
    });
    const approval = await piPlatform("/payments/" + encodeURIComponent(paymentId) + "/approve", { method: "POST" });
    if (!approval.ok) {
      return res.status(approval.status).json({ error: "payment_approve_failed", detail: approval.data });
    }
    await pool.query("UPDATE pi_payments SET status = 'approved' WHERE payment_id = $1", [paymentId]);
    res.json(approval.data);
  } catch (error) {
    sendPaymentError(res, error);
  }
});

app.post("/api/payments/complete", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: "login_required" });
    const paymentId = text(req.body && req.body.paymentId, 120);
    const txid = text(req.body && req.body.txid, 120);
    if (!paymentId || !txid) {
      return res.status(400).json({ error: "invalid_payment" });
    }
    const payload = await completeUserPayment(user, paymentId, txid);
    res.json(payload);
  } catch (error) {
    sendPaymentError(res, error);
  }
});

app.post("/api/payments/incomplete", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: "login_required" });
    const paymentId = text(req.body && req.body.paymentId, 120);
    if (!paymentId) return res.status(400).json({ error: "invalid_payment" });
    const stored = (await pool.query("SELECT * FROM pi_payments WHERE payment_id = $1", [paymentId])).rows[0];
    if (stored && stored.user_id && stored.user_id !== user.id) {
      return res.status(403).json({ error: "invalid_payment" });
    }
    const payment = await getPiPayment(paymentId);
    if (payment.user_uid && user.pi_id && payment.user_uid !== user.pi_id) {
      return res.status(403).json({ error: "invalid_payment" });
    }
    if (payment.status && (payment.status.cancelled || payment.status.user_cancelled)) {
      if (stored) {
        await pool.query("UPDATE pi_payments SET status = 'cancelled' WHERE payment_id = $1", [paymentId]);
      }
      const payload = await bootstrapPayload(user);
      payload.paymentCompleted = false;
      payload.paymentCancelled = true;
      return res.json(payload);
    }
    const txid = text(
      (req.body && req.body.txid) || (payment.transaction && payment.transaction.txid) || (stored && stored.txid) || "",
      120
    );
    if (payment.status && payment.status.developer_completed) {
      const payload = await finishCompletedSubscription(user, paymentId, txid, payment, stored);
      payload.paymentCompleted = true;
      return res.json(payload);
    }
    if (!txid) {
      const payload = await bootstrapPayload(user);
      payload.paymentCompleted = false;
      payload.incompletePayment = true;
      return res.json(payload);
    }
    const payload = await completeUserPayment(user, paymentId, txid);
    payload.paymentCompleted = true;
    res.json(payload);
  } catch (error) {
    sendPaymentError(res, error);
  }
});

app.post("/api/subscribe", async (req, res) => {
  const body = req.body || {};
  const companyName = text(body.company, 24);
  const fromWallet = text(body.fromWallet, 80);
  const memo = text(body.memo, 40);
  const paymentId = text(body.paymentId, 120);
  if (!companyName || !fromWallet) {
    return res.status(400).json({ error: "invalid_subscribe" });
  }
  if (!paymentId) {
    return res.status(400).json({ error: "payment_required" });
  }
  const paid = await pool.query(
    "SELECT 1 FROM pi_payments WHERE payment_id = $1 AND feature = 'subscription' AND status = 'completed'",
    [paymentId]
  );
  if (!paid.rows[0]) {
    return res.status(402).json({ error: "payment_required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await ensurePeriod(client);
    const month = currentMonthKey();
    const company = (await client.query("SELECT * FROM companies WHERE name = $1", [companyName])).rows[0];
    await client.query(
      `INSERT INTO subscriptions (id, company_id, company, plan_id, price_krw, month, demo, from_wallet, memo)
       VALUES ($1, $2, $3, 'monthly', $4, $5, FALSE, $6, $7)
       ON CONFLICT (company, month) DO UPDATE
       SET company_id = EXCLUDED.company_id,
           price_krw = EXCLUDED.price_krw,
           demo = FALSE,
           from_wallet = EXCLUDED.from_wallet,
           memo = EXCLUDED.memo`,
      [crypto.randomUUID(), company ? company.id : "", companyName, LEDGER_FEE_KRW, month, fromWallet, memo]
    );

    let user = await userFromRequest(req, client);
    if (user) {
      const updated = await client.query(
        `UPDATE users
         SET role = 'company', name = $2, pi_id = '', wallet_address = $3, coin = 'Pi'
         WHERE id = $1
         RETURNING *`,
        [user.id, companyName, fromWallet]
      );
      user = updated.rows[0];
    }
    await client.query("COMMIT");
    res.json(await bootstrapPayload(user));
  } catch (error) {
    await client.query("ROLLBACK");
    sendError(res, error);
  } finally {
    client.release();
  }
});

app.post("/api/game/start", async (req, res) => {
  const body = req.body || {};
  const mazeId = Number(body.mazeId);
  const robotId = text(body.robotId, 80);
  if (!Number.isInteger(mazeId) || mazeId < 1 || !robotId) {
    return res.status(400).json({ error: "invalid_game" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = await userFromRequest(req, client);
    if (!user) {
      await client.query("ROLLBACK");
      return res.status(401).json({ error: "login_required" });
    }

    if (!gameFeeEnabled()) {
      await client.query("COMMIT");
      return res.json(await bootstrapPayload(user));
    }

    const locked = (
      await client.query("SELECT * FROM users WHERE id = $1 FOR UPDATE", [user.id])
    ).rows[0];
    const issued = Number(
      ((await client.query("SELECT wwc_issued FROM platform_state WHERE id = 1")).rows[0] || {}).wwc_issued || 0
    );
    const feeWwc = usdToWwcAmount(GAME_FEE_USD, issued);
    const balance = Number(locked.wallet_wwc || 0);
    if (balance < feeWwc) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "wwc_bet_required" });
    }

    await client.query(
      `UPDATE users
       SET wallet_wwc = wallet_wwc - $2
       WHERE id = $1`,
      [user.id, feeWwc]
    );
    await client.query(
      `INSERT INTO game_fee_records (id, user_id, maze_id, robot_id, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [crypto.randomUUID(), user.id, mazeId, robotId, feeWwc]
    );
    await client.query("COMMIT");
    const freshUser = (await pool.query("SELECT * FROM users WHERE id = $1", [user.id])).rows[0];
    const payload = await bootstrapPayload(freshUser);
    payload.gameFeeCharged = feeWwc;
    res.json(payload);
  } catch (error) {
    await client.query("ROLLBACK");
    sendError(res, error);
  } finally {
    client.release();
  }
});

app.post("/api/wwc/deposit", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: "login_required" });
    if (!wwcDexReady()) {
      return res.status(409).json({ error: "dex_wwc_not_ready" });
    }
    return res.status(409).json({ error: "dex_wwc_verify_unavailable" });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/wwc/bet", async (req, res) => {
  try {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: "login_required" });
    if (!gameFeeEnabled()) {
      return res.json(await bootstrapPayload(user));
    }
    if (!wwcDexReady()) {
      return res.status(409).json({ error: "dex_wwc_not_ready" });
    }
    return res.status(409).json({ error: "dex_wwc_verify_unavailable" });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/prize", async (req, res) => {
  const body = req.body || {};
  const mazeId = Number(body.mazeId);
  const robotId = text(body.robotId, 80);
  const solvable = Boolean(body.solvable);
  if (!Number.isInteger(mazeId) || mazeId < 1 || !robotId) {
    return res.status(400).json({ error: "invalid_prize" });
  }
  if (!solvable) {
    return res.status(400).json({ error: "unsolvable" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = await userFromRequest(req, client);
    if (user && user.role === "company") {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "company_no_prize" });
    }
    if (user) {
      const won = await client.query("SELECT 1 FROM won_mazes WHERE user_id = $1 AND maze_id = $2", [user.id, mazeId]);
      if (won.rows[0]) {
        await client.query("ROLLBACK");
        const payload = await bootstrapPayload(user);
        const prior = (
          await pool.query(
            `SELECT prize, paid_usd AS "paidUsd" FROM success_records
             WHERE user_id = $1 AND maze_id = $2
             ORDER BY created_at DESC LIMIT 1`,
            [user.id, mazeId]
          )
        ).rows[0];
        payload.prize = {
          amount: prior ? Number(prior.prize) : 0,
          paidUsd: prior ? Number(prior.paidUsd) : 0,
        };
        payload.piPayout = await payMazePrize(user, mazeId, prior ? Number(prior.paidUsd) : 0);
        return res.json(payload);
      }
    }

    const robot = (
      await client.query(
        `SELECT robots.name, companies.name AS company_name
         FROM robots
         JOIN companies ON companies.id = robots.company_id
         WHERE robots.id = $1`,
        [robotId]
      )
    ).rows[0];
    if (!robot) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "unknown_robot" });
    }

    await ensurePeriod(client);
    await settleHourBonuses(client);
    const state = (await client.query("SELECT * FROM platform_state WHERE id = 1 FOR UPDATE")).rows[0];
    const price = wwcPrice(state.wwc_issued);
    const supplyRemain = Math.max(0, WWC_TOTAL_SUPPLY - Number(state.wwc_issued || 0));
    if (supplyRemain <= 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "supply_exhausted" });
    }

    const amount = roundWwc(Math.min(usdToWwcAmount(PRIZE_USD, state.wwc_issued), supplyRemain));
    const paidUsd = roundWwc(amount * price);
    const memberId = user && user.role !== "company" ? user.pi_id || user.name : "guest";

    await client.query(
      `UPDATE platform_state
       SET wwc_issued = wwc_issued + $1,
           daily_paid = daily_paid + $1,
           daily_paid_usd = daily_paid_usd + $2
       WHERE id = 1`,
      [amount, paidUsd]
    );
    if (user) {
      await client.query("UPDATE users SET wallet_wwc = wallet_wwc + $2 WHERE id = $1", [user.id, amount]);
      await client.query("INSERT INTO won_mazes (user_id, maze_id) VALUES ($1, $2)", [user.id, mazeId]);
    }
    await client.query(
      `INSERT INTO success_records (id, user_id, member_id, prize, robot_model, maze_id, paid_usd)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [crypto.randomUUID(), user ? user.id : null, memberId, amount, robot.name, mazeId, paidUsd]
    );
    await client.query(
      `DELETE FROM success_records
       WHERE id IN (
         SELECT id FROM success_records
         ORDER BY created_at DESC
         OFFSET 1000
       )`
    );
    await client.query("COMMIT");

    const freshUser = user ? (await pool.query("SELECT * FROM users WHERE id = $1", [user.id])).rows[0] : null;
    const payload = await bootstrapPayload(freshUser);
    payload.prize = { amount, paidUsd, robotModel: robot.name, memberId };
    payload.piPayout = await payMazePrize(freshUser, mazeId, paidUsd);
    res.json(payload);
  } catch (error) {
    await client.query("ROLLBACK");
    sendError(res, error);
  } finally {
    client.release();
  }
});

app.use((req, res, next) => {
  if (/^\/(server\.js|package\.json|package-lock\.json|render\.yaml|\.env|db\/|node_modules\/)/.test(req.path)) {
    res.status(404).end();
    return;
  }
  next();
});
app.use("/css", express.static(path.join(ROOT, "css")));
app.use("/js", express.static(path.join(ROOT, "js")));
app.get("/validation-key.txt", (req, res) => {
  const host = String(req.get("x-forwarded-host") || req.get("host") || "")
    .split(",")[0]
    .trim()
    .replace(/:\d+$/, "")
    .toLowerCase();
  const key = PI_PRODUCTION_VALIDATION_HOSTS.has(host)
    ? PI_PRODUCTION_VALIDATION_KEY
    : fs.readFileSync(path.join(ROOT, "public", "validation-key.txt"), "utf8").trim();
  res.type("text/plain").send(key + "\n");
});
app.use(express.static(path.join(ROOT, "public")));
app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile(path.join(ROOT, "index.html"));
});
app.get("/company.html", (_req, res) => {
  res.sendFile(path.join(ROOT, "company.html"));
});
app.get("/privacy.html", (_req, res) => {
  res.sendFile(path.join(ROOT, "privacy.html"));
});
app.get("/terms.html", (_req, res) => {
  res.sendFile(path.join(ROOT, "terms.html"));
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  res.sendFile(path.join(ROOT, "index.html"));
});

if (require.main === module) {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  settleHourBonuses,
  seoulDateTime,
};

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }
  const schema = fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8");
  await pool.query("ALTER TABLE companies ADD COLUMN IF NOT EXISTS homepage TEXT NOT NULL DEFAULT ''").catch(() => {});
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS homepage TEXT NOT NULL DEFAULT ''").catch(() => {});
  await pool.query(schema);
  await pool.query("ALTER TABLE companies ADD COLUMN IF NOT EXISTS homepage TEXT NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS homepage TEXT NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE robots ADD COLUMN IF NOT EXISTS promo_images TEXT NOT NULL DEFAULT '[]'");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS privacy_consent BOOLEAN NOT NULL DEFAULT FALSE");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS game_unlocked BOOLEAN NOT NULL DEFAULT FALSE");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hour_bonus_payouts (
      id TEXT PRIMARY KEY,
      day_key TEXT NOT NULL,
      time_key TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount NUMERIC(18, 4) NOT NULL,
      paid_usd NUMERIC(18, 4) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (day_key, time_key, user_id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hour_bonus_meta (
      id INTEGER PRIMARY KEY,
      cutover_day TEXT NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hour_bonus_carry (
      time_key TEXT PRIMARY KEY,
      carry_usd NUMERIC(18, 4) NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hour_bonus_settlements (
      day_key TEXT NOT NULL,
      time_key TEXT NOT NULL,
      pool_usd NUMERIC(18, 4) NOT NULL,
      winner_count INTEGER NOT NULL,
      carried BOOLEAN NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (day_key, time_key)
    )
  `);
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'hour_bonus_carry' AND column_name = 'hour_key'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'hour_bonus_carry' AND column_name = 'time_key'
      ) THEN
        ALTER TABLE hour_bonus_carry RENAME COLUMN hour_key TO time_key;
      END IF;
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'hour_bonus_settlements' AND column_name = 'hour_key'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'hour_bonus_settlements' AND column_name = 'time_key'
      ) THEN
        ALTER TABLE hour_bonus_settlements RENAME COLUMN hour_key TO time_key;
      END IF;
    END $$;
  `);
  await pool.query("UPDATE subscriptions SET price_krw = $1 WHERE price_krw = $2", [LEDGER_FEE_KRW, MONTHLY_FEE_KRW]);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pi_payments (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL UNIQUE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      direction TEXT NOT NULL,
      feature TEXT NOT NULL,
      amount NUMERIC(18, 7) NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      maze_id INTEGER,
      txid TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    UPDATE companies SET homepage = 'company.html?id=' || id
    WHERE custom = FALSE AND (homepage IS NULL OR homepage = '')
  `);
  await migrateCustomRobotsIntoMockSlots(pool);
  await ensurePeriod(pool);
  app.listen(PORT, () => {
    console.log("roboad listening on " + PORT);
  });
}

function createPool() {
  const url = process.env.DATABASE_URL || "";
  const sslNeeded = process.env.DATABASE_SSL === "true" || /render\.com|sslmode=require/.test(url);
  return new Pool({
    connectionString: url,
    ssl: sslNeeded ? { rejectUnauthorized: false } : undefined,
  });
}

function loadEnvFile() {
  const file = path.join(__dirname, ".env");
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const index = trimmed.indexOf("=");
      if (index < 1) return;
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim();
      if (!process.env[key]) process.env[key] = value;
    });
}

async function nextMockRobot(db) {
  const result = await db.query(
    `SELECT * FROM robots
     WHERE custom = FALSE AND id = ANY($1::text[])
     ORDER BY array_position($1::text[], id)
     LIMIT 1`,
    [MOCK_ROBOT_IDS]
  );
  return result.rows[0] || null;
}

async function placeRegisteredRobot(db, robot) {
  const mock = await nextMockRobot(db);
  if (mock) {
    await db.query(
      `UPDATE robots
       SET name = $1, type = $2, company_id = $3, color = $4, image_url = $5, promo_images = $6, custom = TRUE
       WHERE id = $7`,
      [robot.name, robot.type, robot.companyId, robot.color, robot.imageUrl, JSON.stringify(robot.promoImages || [robot.imageUrl]), mock.id]
    );
    return mock.id;
  }
  const robotId = "custom-" + Date.now();
  await db.query(
    `INSERT INTO robots (id, name, type, company_id, color, image_url, promo_images, custom)
     VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
    [robotId, robot.name, robot.type, robot.companyId, robot.color, robot.imageUrl, JSON.stringify(robot.promoImages || [robot.imageUrl])]
  );
  return robotId;
}

async function migrateCustomRobotsIntoMockSlots(db) {
  const extras = (
    await db.query(`SELECT * FROM robots WHERE id LIKE 'custom-%' ORDER BY created_at, id`)
  ).rows;
  for (const robot of extras) {
    const mock = await nextMockRobot(db);
    if (!mock) break;
    await db.query(
      `UPDATE robots
       SET name = $1, type = $2, company_id = $3, color = $4, image_url = $5, promo_images = $6, custom = TRUE
       WHERE id = $7`,
      [robot.name, robot.type, robot.company_id, robot.color, robot.image_url, robot.promo_images || "[]", mock.id]
    );
    await db.query("DELETE FROM robots WHERE id = $1", [robot.id]);
  }
}

async function bootstrapPayload(user) {
  await ensurePeriod(pool);
  await settleHourBonuses(pool);
  const state = (await pool.query("SELECT * FROM platform_state WHERE id = 1")).rows[0];
  const freshUser = user
    ? (await pool.query("SELECT * FROM users WHERE id = $1", [user.id])).rows[0] || user
    : null;
  user = freshUser;
  const companies = (await pool.query("SELECT id, name, short, color, homepage FROM companies ORDER BY custom, name")).rows;
  const robots = (
    await pool.query(
      `SELECT robots.id, robots.name, robots.type, robots.company_id AS "companyId",
              robots.color, robots.image_url AS "imageUrl", robots.promo_images AS "promoImages",
              companies.name AS "companyName"
       FROM robots
       JOIN companies ON companies.id = robots.company_id
       ORDER BY
         CASE robots.id
           WHEN 'h1' THEN 1
           WHEN 'd1' THEN 2
           WHEN 'w1' THEN 3
           WHEN 's1' THEN 4
           WHEN 'm1' THEN 5
           WHEN 'c1' THEN 6
           ELSE 100
         END,
         robots.created_at, robots.id`
    )
  ).rows.map((robot) => ({
    id: robot.id,
    name: robot.name,
    type: robot.type,
    companyId: robot.companyId,
    color: robot.color,
    imageUrl: robot.imageUrl,
    promoImages: parsePromoImages(robot.promoImages, robot.imageUrl),
    companyName: robot.companyName,
  }));
  const subscriptions = (
    await pool.query(
      `SELECT company_id AS "companyId", company, plan_id AS "planId", price_krw AS price, month, demo
       FROM subscriptions
       WHERE month = $1
       ORDER BY demo DESC, company`,
      [currentMonthKey()]
    )
  ).rows;
  const successRecords = await readSuccessRecords();
  const wonMazeIds = user
    ? (await pool.query("SELECT maze_id FROM won_mazes WHERE user_id = $1", [user.id])).rows.map((row) => Number(row.maze_id))
    : [];

  return {
    db: true,
    user: user ? publicUser(user) : null,
    wallet: user ? Number(user.wallet_wwc) : 0,
    gameFee: {
      enabled: gameFeeEnabled(),
      minWwc: usdToWwcAmount(BET_USD, state.wwc_issued),
      feeWwc: usdToWwcAmount(GAME_FEE_USD, state.wwc_issued),
      betUsd: BET_USD,
      feeUsd: GAME_FEE_USD,
      prizeUsd: PRIZE_USD,
      unlocked: user ? Number(user.wallet_wwc) >= usdToWwcAmount(GAME_FEE_USD, state.wwc_issued) : false,
      dexReady: wwcDexReady(),
    },
    subscribed: await userHasPaidSubscription(user),
    wwcIssued: Number(state.wwc_issued),
    dailyDate: state.daily_date,
    dailyPaid: Number(state.daily_paid),
    dailyPaidUsd: Number(state.daily_paid_usd),
    prizeMonth: state.prize_month,
    companies,
    robots,
    subscriptions: subscriptions.map((item) => ({
      companyId: item.companyId,
      company: item.company,
      planId: item.planId,
      price: Number(item.price),
      month: item.month,
      demo: Boolean(item.demo),
    })),
    successRecords,
    wonMazeIds,
  };
}

async function readSuccessRecords() {
  return (
    await pool.query(
      `SELECT s.id, s.member_id AS "memberId", u.wallet_address AS "walletAddress",
              u.country AS country, s.prize, s.robot_model AS "robotModel",
              s.maze_id AS "mazeId", s.created_at AS at
       FROM success_records s
       LEFT JOIN users u ON u.id = s.user_id
         OR (s.user_id IS NULL AND (u.pi_id = s.member_id OR u.name = s.member_id))
       ORDER BY s.created_at ASC`
    )
  ).rows.map((row) => ({
    id: row.id,
    memberId: row.memberId,
    walletAddress: String(row.walletAddress || "").trim(),
    country: String(row.country || "").trim(),
    prize: Number(row.prize),
    robotModel: row.robotModel,
    mazeId: Number(row.mazeId),
    at: new Date(row.at).toISOString(),
  }));
}

async function ensurePeriod(db) {
  const month = currentMonthKey();
  const day = currentDayKey();
  const state = (await db.query("SELECT * FROM platform_state WHERE id = 1")).rows[0];
  if (!state) return;
  if (state.prize_month !== month) {
    await db.query("UPDATE platform_state SET prize_month = $1 WHERE id = 1", [month]);
  }
  for (const company of DEFAULT_COMPANIES) {
    await db.query(
      `INSERT INTO subscriptions (id, company_id, company, plan_id, price_krw, month, demo)
       VALUES ($1, $2, $3, 'monthly', $4, $5, TRUE)
       ON CONFLICT (company, month) DO NOTHING`,
      ["demo-" + company.id + "-" + month, company.id, company.name, LEDGER_FEE_KRW, month]
    );
  }
  if (state.daily_date !== day) {
    await db.query(
      `UPDATE platform_state
       SET daily_date = $1, daily_paid = 0, daily_paid_usd = 0
       WHERE id = 1`,
      [day]
    );
  }
}

async function verifyPiAccessToken(accessToken) {
  const response = await fetch(PI_API_BASE + "/me", {
    method: "GET",
    headers: { Authorization: "Bearer " + accessToken },
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    const error = new Error("pi_login_failed");
    error.status = 401;
    throw error;
  }
  const uid = text((data && data.uid) || (data && data.user && data.user.uid), 80);
  const username = text((data && data.username) || (data && data.user && data.user.username) || uid, 80);
  if (!response.ok || !uid) {
    const error = new Error("pi_login_failed");
    error.status = response.status >= 400 ? response.status : 502;
    throw error;
  }
  return { uid: uid, username: username };
}

async function findOrCreatePiUser(piUser) {
  const uid = text(piUser.uid, 80);
  const username = text(piUser.username, 80) || uid;
  const existing = await pool.query(
    `SELECT * FROM users
     WHERE role = 'member'
       AND (
         pi_id = $1
         OR pi_id = $2
         OR name = $2
       )
     ORDER BY created_at ASC
     LIMIT 1`,
    [uid, username]
  );
  if (existing.rows[0]) {
    if (existing.rows[0].pi_id !== uid) {
      const updated = await pool.query(
        `UPDATE users SET pi_id = $2, name = $3 WHERE id = $1 RETURNING *`,
        [existing.rows[0].id, uid, username]
      );
      return updated.rows[0];
    }
    return existing.rows[0];
  }

  const inserted = await pool.query(
    `INSERT INTO users (
       id, role, pi_id, name, email, password_hash, phone, country, dial, lang, wallet_address, coin, homepage, privacy_consent
     ) VALUES ($1,'member',$2,$3,$4,$5,'','KR','+82','ko','','WWC','', FALSE)
     RETURNING *`,
    [
      crypto.randomUUID(),
      uid,
      username,
      "pi-" + uid.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 60) + "@pi.local",
      hashPassword(crypto.randomBytes(12).toString("hex")),
    ]
  );
  return inserted.rows[0];
}

async function userFromRequest(req, db) {
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const query = db || pool;
  const result = await query.query(
    `SELECT users.*
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token = $1`,
    [token]
  );
  return result.rows[0] || null;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    piId: user.pi_id,
    email: user.email,
    role: user.role,
    coin: user.coin,
    walletAddress: user.wallet_address,
    homepage: user.homepage || "",
    country: user.country,
    dial: user.dial,
    phone: user.phone,
    lang: user.lang,
  };
}

function envFlag(name) {
  return String(process.env[name] || "").trim().toLowerCase() === "true";
}

function gameFeeEnabled() {
  return envFlag("WWC_GAME_FEE_ENABLED");
}

function wwcDexReady() {
  return envFlag("WWC_DEX_READY");
}

function piApiKey() {
  return String(process.env.PI_API_KEY || "").trim();
}

function piWalletSeed() {
  return String(process.env.PI_WALLET_PRIVATE_SEED || "").trim();
}

async function piPlatform(path, options) {
  const key = piApiKey();
  if (!key) {
    const error = new Error("pi_api_key_missing");
    error.status = 503;
    error.code = "pi_api_key_missing";
    throw error;
  }
  const response = await fetch(PI_API_BASE + path, {
    method: (options && options.method) || "GET",
    headers: Object.assign(
      { Authorization: "Key " + key },
      options && options.body ? { "Content-Type": "application/json" } : {},
      (options && options.headers) || {}
    ),
    body: options && options.body ? options.body : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data: data };
}

async function getPiPayment(paymentId) {
  const result = await piPlatform("/payments/" + encodeURIComponent(paymentId));
  if (!result.ok || !result.data || !result.data.identifier) {
    const error = new Error("payment_lookup_failed");
    error.status = result.status || 502;
    error.code = "payment_lookup_failed";
    throw error;
  }
  return result.data;
}

async function currentPiUsd() {
  if (Date.now() - piRates.fetchedAt < 10 * 60 * 1000) return piRates.piUsd;
  try {
    const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd");
    const data = await response.json();
    if (data && data["pi-network"] && Number(data["pi-network"].usd) > 0) {
      piRates = { piUsd: Number(data["pi-network"].usd), fetchedAt: Date.now() };
    }
  } catch (error) {
    piRates.fetchedAt = Date.now();
  }
  return piRates.piUsd;
}

async function monthlyFeePi() {
  const usdKrw = await currentUsdKrw();
  const piUsd = await currentPiUsd();
  return roundPrice(MONTHLY_FEE_KRW / usdKrw / piUsd);
}

async function assertSubscriptionPayment(payment, companyName) {
  const expected = await monthlyFeePi();
  const amount = Number(payment && payment.amount);
  const metadata = (payment && payment.metadata) || {};
  if (!payment || payment.direction !== "user_to_app") {
    const error = new Error("invalid_payment");
    error.status = 400;
    error.code = "invalid_payment";
    throw error;
  }
  if (payment.status && (payment.status.cancelled || payment.status.user_cancelled)) {
    const error = new Error("payment_cancelled");
    error.status = 409;
    error.code = "payment_cancelled";
    throw error;
  }
  if (!(amount > 0) || Math.abs(amount - expected) > Math.max(0.05, expected * 0.08)) {
    const error = new Error("payment_amount_mismatch");
    error.status = 400;
    error.code = "payment_amount_mismatch";
    throw error;
  }
  if (metadata.feature && metadata.feature !== "subscription") {
    const error = new Error("invalid_payment");
    error.status = 400;
    error.code = "invalid_payment";
    throw error;
  }
  if (metadata.company && text(metadata.company, 24) !== companyName) {
    const error = new Error("invalid_payment");
    error.status = 400;
    error.code = "invalid_payment";
    throw error;
  }
}

async function savePiPayment(entry) {
  await pool.query(
    `INSERT INTO pi_payments (id, payment_id, user_id, direction, feature, amount, company, maze_id, txid, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (payment_id) DO UPDATE
     SET user_id = EXCLUDED.user_id,
         amount = EXCLUDED.amount,
         company = EXCLUDED.company,
         maze_id = COALESCE(EXCLUDED.maze_id, pi_payments.maze_id),
         txid = CASE WHEN EXCLUDED.txid = '' THEN pi_payments.txid ELSE EXCLUDED.txid END,
         status = EXCLUDED.status`,
    [
      crypto.randomUUID(),
      entry.paymentId,
      entry.userId || null,
      entry.direction,
      entry.feature,
      entry.amount,
      entry.company || "",
      entry.mazeId || null,
      entry.txid || "",
      entry.status,
    ]
  );
}

async function recordPaidSubscription(user, companyName, payment) {
  const month = currentMonthKey();
  const company = (await pool.query("SELECT * FROM companies WHERE name = $1", [companyName])).rows[0];
  const fromWallet = text((payment && payment.from_address) || (user && user.wallet_address) || "pi-wallet", 80);
  await pool.query(
    `INSERT INTO subscriptions (id, company_id, company, plan_id, price_krw, month, demo, from_wallet, memo)
     VALUES ($1, $2, $3, 'monthly', $4, $5, FALSE, $6, $7)
     ON CONFLICT (company, month) DO UPDATE
     SET company_id = EXCLUDED.company_id,
         price_krw = EXCLUDED.price_krw,
         demo = FALSE,
         from_wallet = EXCLUDED.from_wallet,
         memo = EXCLUDED.memo`,
    [
      crypto.randomUUID(),
      company ? company.id : "",
      companyName,
      LEDGER_FEE_KRW,
      month,
      fromWallet,
      text((payment && payment.memo) || "Pi subscription", 40),
    ]
  );
  if (user) {
    await pool.query(
      `UPDATE users
       SET role = 'company', name = $2, wallet_address = CASE WHEN wallet_address = '' THEN $3 ELSE wallet_address END, coin = 'Pi'
       WHERE id = $1`,
      [user.id, companyName, fromWallet]
    );
  }
}

async function finishCompletedSubscription(user, paymentId, txid, payment, stored) {
  const companyName = text((stored && stored.company) || (payment.metadata && payment.metadata.company) || user.name, 24);
  await assertSubscriptionPayment(payment, companyName);
  await savePiPayment({
    paymentId: paymentId,
    userId: user.id,
    direction: "user_to_app",
    feature: "subscription",
    amount: Number(payment.amount),
    company: companyName,
    txid: txid || (stored && stored.txid) || "",
    status: "completed",
  });
  await recordPaidSubscription(user, companyName, payment);
  const freshUser = (await pool.query("SELECT * FROM users WHERE id = $1", [user.id])).rows[0];
  const payload = await bootstrapPayload(freshUser);
  payload.payment = { paymentId: paymentId, txid: txid, feature: "subscription", company: companyName };
  return payload;
}

async function completeUserPayment(user, paymentId, txid) {
  const stored = (await pool.query("SELECT * FROM pi_payments WHERE payment_id = $1", [paymentId])).rows[0];
  const payment = await getPiPayment(paymentId);
  if (payment.status && payment.status.developer_completed) {
    return finishCompletedSubscription(user, paymentId, txid, payment, stored);
  }
  const companyName = text((stored && stored.company) || (payment.metadata && payment.metadata.company) || user.name, 24);
  await assertSubscriptionPayment(payment, companyName);
  const completion = await piPlatform("/payments/" + encodeURIComponent(paymentId) + "/complete", {
    method: "POST",
    body: JSON.stringify({ txid: txid }),
  });
  if (!completion.ok) {
    const error = new Error("payment_complete_failed");
    error.status = completion.status;
    error.code = "payment_complete_failed";
    throw error;
  }
  const verified = completion.data || payment;
  if (!(verified.status && verified.status.developer_completed)) {
    const error = new Error("payment_complete_failed");
    error.status = 502;
    error.code = "payment_complete_failed";
    throw error;
  }
  await savePiPayment({
    paymentId: paymentId,
    userId: user.id,
    direction: "user_to_app",
    feature: "subscription",
    amount: Number(verified.amount || payment.amount),
    company: companyName,
    txid: txid,
    status: "completed",
  });
  await recordPaidSubscription(user, companyName, verified);
  const freshUser = (await pool.query("SELECT * FROM users WHERE id = $1", [user.id])).rows[0];
  const payload = await bootstrapPayload(freshUser);
  payload.payment = { paymentId: paymentId, txid: txid, feature: "subscription", company: companyName };
  return payload;
}

async function companyHasPaidSubscription(companyName) {
  const name = text(companyName, 24);
  if (!name) return false;
  const result = await pool.query(
    `SELECT 1 FROM subscriptions
     WHERE month = $1 AND demo = FALSE AND company = $2
     LIMIT 1`,
    [currentMonthKey(), name]
  );
  return Boolean(result.rows[0]);
}

async function userHasPaidSubscription(user) {
  if (!user) return false;
  if (await companyHasPaidSubscription(user.name)) return true;
  const result = await pool.query(
    `SELECT 1 FROM pi_payments
     WHERE user_id = $1 AND feature = 'subscription' AND status = 'completed'
       AND created_at >= date_trunc('month', NOW())
     LIMIT 1`,
    [user.id]
  );
  return Boolean(result.rows[0]);
}

function loadPiBackend() {
  const loaded = require("pi-backend");
  return loaded && loaded.default ? loaded.default : loaded;
}

async function payMazePrize(user, mazeId, paidUsd) {
  if (!user || user.role === "company") {
    return { ok: false, error: "company_no_prize" };
  }
  const existing = await pool.query(
    `SELECT payment_id, txid, status FROM pi_payments
     WHERE user_id = $1 AND feature = 'prize' AND maze_id = $2 AND status = 'completed'
     LIMIT 1`,
    [user.id, mazeId]
  );
  if (existing.rows[0]) {
    return { ok: true, paymentId: existing.rows[0].payment_id, txid: existing.rows[0].txid, reused: true };
  }
  if (!piApiKey() || !piWalletSeed()) {
    return { ok: false, error: "pi_payout_unconfigured" };
  }
  if (!user.pi_id) {
    return { ok: false, error: "pi_uid_missing" };
  }
  try {
    const piUsd = await currentPiUsd();
    const amount = Math.max(0.01, roundPrice(Number(paidUsd) / piUsd));
    const PiNetwork = loadPiBackend();
    const pi = new PiNetwork(piApiKey(), piWalletSeed());
    const paymentId = await pi.createPayment({
      amount: amount,
      memo: "RoboAd Maze prize",
      metadata: { feature: "prize", mazeId: mazeId, userId: user.id },
      uid: user.pi_id,
    });
    await savePiPayment({
      paymentId: paymentId,
      userId: user.id,
      direction: "app_to_user",
      feature: "prize",
      amount: amount,
      mazeId: mazeId,
      status: "created",
    });
    const txid = await pi.submitPayment(paymentId);
    const completed = await pi.completePayment(paymentId, txid);
    await savePiPayment({
      paymentId: paymentId,
      userId: user.id,
      direction: "app_to_user",
      feature: "prize",
      amount: amount,
      mazeId: mazeId,
      txid: txid,
      status: completed && completed.status && completed.status.developer_completed ? "completed" : "submitted",
    });
    return {
      ok: Boolean(completed && completed.status && completed.status.developer_completed),
      paymentId: paymentId,
      txid: txid,
      amount: amount,
    };
  } catch (error) {
    console.error(error);
    return { ok: false, error: error.code || error.message || "pi_payout_failed" };
  }
}

function sendPaymentError(res, error) {
  const status = Number(error && error.status) || 500;
  const code = (error && error.code) || (error && error.message) || "server_error";
  if (status >= 500) console.error(error);
  res.status(status).json({ error: code });
}

async function currentUsdKrw() {
  if (Date.now() - rates.fetchedAt < 10 * 60 * 1000) return rates.usdKrw;
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await response.json();
    if (data && data.rates && Number(data.rates.KRW) > 0) {
      rates = { usdKrw: Number(data.rates.KRW), fetchedAt: Date.now() };
    }
  } catch (error) {
    rates.fetchedAt = Date.now();
  }
  return rates.usdKrw;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return salt + ":" + hash;
}

function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const hash = crypto.scryptSync(password, parts[0], 32);
  const expected = Buffer.from(parts[1], "hex");
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
}

function wwcPrice(issued) {
  return roundPrice(WWC_START_PRICE_USD + (Number(issued) || 0) / WWC_PRICE_ISSUE_UNIT);
}

function currentMonthKey() {
  const now = seoulNow();
  return now.year + "-" + pad2(now.month);
}

function currentDayKey() {
  const now = seoulNow();
  return now.year + "-" + pad2(now.month) + "-" + pad2(now.day);
}

function seoulNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const read = (type) => Number(parts.find((part) => part.type === type).value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function roundPrice(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
}

function roundWwc(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
}

function usdToWwcAmount(usd, issued) {
  return roundWwc(Number(usd) / wwcPrice(issued));
}

function seoulDateTime(value) {
  const date = value ? new Date(value) : new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type) => parts.find((part) => part.type === type).value;
  return {
    dayKey: read("year") + "-" + read("month") + "-" + read("day"),
    hour: read("hour"),
    hm: read("hour") + ":" + read("minute"),
  };
}

function nextSeoulDayKey(dayKey) {
  const date = new Date(dayKey + "T00:00:00+09:00");
  date.setTime(date.getTime() + 24 * 60 * 60 * 1000);
  return seoulDateTime(date).dayKey;
}

function isPgPool(db) {
  return Boolean(db && db instanceof Pool);
}

async function settleHourBonuses(db) {
  const ownsClient = isPgPool(db);
  const client = ownsClient ? await db.connect() : db;
  try {
    if (ownsClient) await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(872314)");
    await settleHourBonusesLocked(client);
    if (ownsClient) await client.query("COMMIT");
  } catch (error) {
    if (ownsClient) await client.query("ROLLBACK");
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

function subscriptionCountForSlot(subscriptions, dayKey, timeKey) {
  let count = 0;
  subscriptions.forEach((row) => {
    const stamp = seoulDateTime(row.created_at);
    if (stamp.hm === timeKey && stamp.dayKey <= dayKey) count += 1;
  });
  return count;
}

async function settleHourBonusesLocked(db) {
  const now = seoulDateTime();
  await db.query(
    `INSERT INTO hour_bonus_meta (id, cutover_day)
     VALUES (1, $1)
     ON CONFLICT (id) DO NOTHING`,
    [now.dayKey]
  );
  const cutoverDay = (
    await db.query("SELECT cutover_day FROM hour_bonus_meta WHERE id = 1")
  ).rows[0].cutover_day;

  const subscriptions = (
    await db.query("SELECT created_at FROM subscriptions WHERE demo = FALSE")
  ).rows;

  const settledRows = (
    await db.query("SELECT day_key, time_key FROM hour_bonus_settlements")
  ).rows;
  const settled = {};
  settledRows.forEach((row) => {
    settled[row.day_key + "T" + row.time_key] = true;
  });

  const carryRows = (await db.query("SELECT time_key, carry_usd FROM hour_bonus_carry")).rows;
  const carry = {};
  carryRows.forEach((row) => {
    carry[row.time_key] = Number(row.carry_usd) || 0;
  });

  const slotSet = {};
  subscriptions.forEach((row) => {
    slotSet[seoulDateTime(row.created_at).hm] = true;
  });
  Object.keys(carry).forEach((timeKey) => {
    if (carry[timeKey] > 0 && timeKey.indexOf(":") !== -1) slotSet[timeKey] = true;
  });
  const slotKeys = Object.keys(slotSet).sort();

  const wins = (
    await db.query(
      `SELECT id, user_id, prize, paid_usd, created_at
       FROM success_records
       WHERE user_id IS NOT NULL
       ORDER BY created_at ASC`
    )
  ).rows;
  const winnersBySlot = {};
  wins.forEach((row) => {
    const stamp = seoulDateTime(row.created_at);
    const key = stamp.dayKey + "T" + stamp.hm;
    if (!winnersBySlot[key]) winnersBySlot[key] = { users: {}, records: {} };
    winnersBySlot[key].users[row.user_id] = true;
    winnersBySlot[key].records[row.user_id] = row;
  });

  const priceRow = (await db.query("SELECT wwc_issued FROM platform_state WHERE id = 1")).rows[0] || {};
  let issued = Number(priceRow.wwc_issued || 0);

  for (let dayKey = cutoverDay; dayKey <= now.dayKey; dayKey = nextSeoulDayKey(dayKey)) {
    for (let i = 0; i < slotKeys.length; i += 1) {
      const timeKey = slotKeys[i];
      if (dayKey === now.dayKey && timeKey >= now.hm) continue;
      const slotKey = dayKey + "T" + timeKey;
      if (settled[slotKey]) continue;
      const dailyUsd = HOUR_BONUS_USD * subscriptionCountForSlot(subscriptions, dayKey, timeKey);
      const carriedUsd = carry[timeKey] || 0;
      if (dailyUsd <= 0 && carriedUsd <= 0) continue;

      const hourKey = timeKey.slice(0, 2);
      const legacy = await db.query(
        `SELECT 1 FROM hour_bonus_payouts
         WHERE day_key = $1 AND (time_key = $2 OR time_key = $3)
         LIMIT 1`,
        [dayKey, timeKey, hourKey]
      );
      if (legacy.rows[0]) {
        await db.query(
          `INSERT INTO hour_bonus_settlements (day_key, time_key, pool_usd, winner_count, carried)
           VALUES ($1, $2, $3, 0, FALSE)
           ON CONFLICT (day_key, time_key) DO NOTHING`,
          [dayKey, timeKey, dailyUsd + carriedUsd]
        );
        settled[slotKey] = true;
        continue;
      }

      const poolUsd = roundWwc(dailyUsd + carriedUsd);
      const group = winnersBySlot[slotKey];
      const userIds = group ? Object.keys(group.users) : [];
      if (!userIds.length) {
        carry[timeKey] = poolUsd;
        await db.query(
          `INSERT INTO hour_bonus_carry (time_key, carry_usd, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (time_key) DO UPDATE SET carry_usd = EXCLUDED.carry_usd, updated_at = NOW()`,
          [timeKey, poolUsd]
        );
        await db.query(
          `INSERT INTO hour_bonus_settlements (day_key, time_key, pool_usd, winner_count, carried)
           VALUES ($1, $2, $3, 0, TRUE)
           ON CONFLICT (day_key, time_key) DO NOTHING`,
          [dayKey, timeKey, poolUsd]
        );
        settled[slotKey] = true;
        continue;
      }

      const shareUsd = roundWwc(poolUsd / userIds.length);
      const shareWwc = usdToWwcAmount(shareUsd, issued);
      for (let j = 0; j < userIds.length; j += 1) {
        const userId = userIds[j];
        const inserted = await db.query(
          `INSERT INTO hour_bonus_payouts (id, day_key, time_key, user_id, amount, paid_usd)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (day_key, time_key, user_id) DO NOTHING
           RETURNING id`,
          [crypto.randomUUID(), dayKey, timeKey, userId, shareWwc, shareUsd]
        );
        if (!inserted.rows[0]) continue;
        await db.query("UPDATE users SET wallet_wwc = wallet_wwc + $2 WHERE id = $1", [userId, shareWwc]);
        await db.query(
          "UPDATE platform_state SET wwc_issued = wwc_issued + $1, daily_paid = daily_paid + $1, daily_paid_usd = daily_paid_usd + $2 WHERE id = 1",
          [shareWwc, shareUsd]
        );
        issued = roundWwc(issued + shareWwc);
        const record = group.records[userId];
        if (record) {
          await db.query("UPDATE success_records SET prize = prize + $2, paid_usd = paid_usd + $3 WHERE id = $1", [
            record.id,
            shareWwc,
            shareUsd,
          ]);
        }
      }
      carry[timeKey] = 0;
      await db.query(
        `INSERT INTO hour_bonus_carry (time_key, carry_usd, updated_at)
         VALUES ($1, 0, NOW())
         ON CONFLICT (time_key) DO UPDATE SET carry_usd = 0, updated_at = NOW()`,
        [timeKey]
      );
      await db.query(
        `INSERT INTO hour_bonus_settlements (day_key, time_key, pool_usd, winner_count, carried)
         VALUES ($1, $2, $3, $4, FALSE)
         ON CONFLICT (day_key, time_key) DO NOTHING`,
        [dayKey, timeKey, poolUsd, userIds.length]
      );
      settled[slotKey] = true;
    }
    if (dayKey === now.dayKey) break;
  }
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function text(value, max) {
  return String(value || "").trim().slice(0, max);
}

function normalizePiAppAddress(value) {
  let raw = text(value, 120);
  if (!raw) return "";
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  try {
    const url = new URL(raw);
    if (!/\.pinet\.com$/i.test(url.hostname)) return null;
    return "https://" + url.hostname.toLowerCase();
  } catch (error) {
    return null;
  }
}

function parsePromoImages(value, fallback) {
  let list = [];
  if (Array.isArray(value)) list = value;
  else {
    try {
      const parsed = JSON.parse(value || "[]");
      if (Array.isArray(parsed)) list = parsed;
    } catch (error) {
      list = [];
    }
  }
  const images = list.map((item) => String(item || "")).filter((item) => item.startsWith("data:image/")).slice(0, 5);
  if (!images.length && String(fallback || "").startsWith("data:image/")) images.push(String(fallback));
  return images;
}

function promoImagesFromBody(body) {
  return parsePromoImages(body && body.promoImages, body && body.imageUrl);
}

function sendError(res, error) {
  console.error(error);
  res.status(500).json({ error: "server_error" });
}
