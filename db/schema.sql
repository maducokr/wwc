CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('member', 'company')),
  pi_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT NOT NULL,
  country TEXT NOT NULL,
  dial TEXT NOT NULL,
  lang TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  homepage TEXT NOT NULL DEFAULT '',
  privacy_consent BOOLEAN NOT NULL DEFAULT FALSE,
  coin TEXT NOT NULL,
  wallet_wwc NUMERIC(18, 4) NOT NULL DEFAULT 0,
  game_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  short TEXT NOT NULL,
  color TEXT NOT NULL,
  homepage TEXT NOT NULL DEFAULT '',
  custom BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS robots (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id),
  color TEXT NOT NULL,
  image_url TEXT,
  promo_images TEXT NOT NULL DEFAULT '[]',
  custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  price_krw INTEGER NOT NULL,
  month TEXT NOT NULL,
  demo BOOLEAN NOT NULL DEFAULT FALSE,
  from_wallet TEXT,
  memo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company, month)
);

CREATE TABLE IF NOT EXISTS platform_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  wwc_issued NUMERIC(18, 4) NOT NULL DEFAULT 0,
  daily_date TEXT NOT NULL DEFAULT '',
  daily_paid NUMERIC(18, 4) NOT NULL DEFAULT 0,
  daily_paid_usd NUMERIC(18, 4) NOT NULL DEFAULT 0,
  prize_month TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS success_records (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  member_id TEXT NOT NULL,
  prize NUMERIC(18, 4) NOT NULL,
  robot_model TEXT NOT NULL,
  maze_id INTEGER NOT NULL,
  paid_usd NUMERIC(18, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS won_mazes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  maze_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, maze_id)
);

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
);

CREATE TABLE IF NOT EXISTS game_fee_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  maze_id INTEGER,
  robot_id TEXT NOT NULL DEFAULT '',
  amount NUMERIC(18, 4) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wwc_deposits (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(18, 4) NOT NULL,
  txid TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hour_bonus_payouts (
  id TEXT PRIMARY KEY,
  day_key TEXT NOT NULL,
  time_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(18, 4) NOT NULL,
  paid_usd NUMERIC(18, 4) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (day_key, time_key, user_id)
);

CREATE TABLE IF NOT EXISTS hour_bonus_meta (
  id INTEGER PRIMARY KEY,
  cutover_day TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hour_bonus_carry (
  time_key TEXT PRIMARY KEY,
  carry_usd NUMERIC(18, 4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hour_bonus_settlements (
  day_key TEXT NOT NULL,
  time_key TEXT NOT NULL,
  pool_usd NUMERIC(18, 4) NOT NULL,
  winner_count INTEGER NOT NULL,
  carried BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (day_key, time_key)
);

CREATE INDEX IF NOT EXISTS success_records_created_at_idx ON success_records (created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS pi_payments_user_id_idx ON pi_payments (user_id);
CREATE INDEX IF NOT EXISTS game_fee_records_user_id_idx ON game_fee_records (user_id);
CREATE INDEX IF NOT EXISTS wwc_deposits_user_id_idx ON wwc_deposits (user_id);

INSERT INTO platform_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO companies (id, name, short, color, homepage, custom) VALUES
  ('hanbit', '한빛로보틱스', 'HANBIT', '#1f6feb', 'company.html?id=hanbit', FALSE),
  ('nebal', '네발로보', 'NEBAL', '#d97706', 'company.html?id=nebal', FALSE),
  ('ares', '아레스모빌', 'ARES', '#6b7280', 'company.html?id=ares', FALSE),
  ('skyon', '스카이온드론', 'SKYON', '#0ea5e9', 'company.html?id=skyon', FALSE),
  ('mecha', '메카워크스', 'MECHA', '#16a34a', 'company.html?id=mecha', FALSE),
  ('careo', '케어오', 'CAREO', '#db2777', 'company.html?id=careo', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO robots (id, name, type, company_id, color, custom) VALUES
  ('h1', '한빛 H1', 'human', 'hanbit', '#1f6feb', FALSE),
  ('d1', '네발 D1', 'dog', 'nebal', '#d97706', FALSE),
  ('w1', '아레스 W1', 'weapon', 'ares', '#6b7280', FALSE),
  ('s1', '스카이 S1', 'drone', 'skyon', '#0ea5e9', FALSE),
  ('m1', '메카 M1', 'industrial', 'mecha', '#16a34a', FALSE),
  ('c1', '케어 C1', 'service', 'careo', '#db2777', FALSE)
ON CONFLICT (id) DO NOTHING;
