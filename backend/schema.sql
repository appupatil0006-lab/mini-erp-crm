-- Mini ERP + CRM Operations Portal
-- Full database schema (PostgreSQL)
-- Run this once against your database before starting the server.
-- Safe to re-run: uses IF NOT EXISTS / DO blocks for enums.

-- ============ ENUMS ============
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'SALES', 'WAREHOUSE', 'ACCOUNTS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE customer_type AS ENUM ('RETAIL', 'WHOLESALE', 'DISTRIBUTOR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE customer_status AS ENUM ('LEAD', 'ACTIVE', 'INACTIVE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE movement_type AS ENUM ('IN', 'OUT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE challan_status AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ USERS ============
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ CUSTOMERS ============
CREATE TABLE IF NOT EXISTS customers (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(150) NOT NULL,
  mobile         VARCHAR(20)  NOT NULL,
  email          VARCHAR(150),
  business_name  VARCHAR(150),
  gst_number     VARCHAR(30),
  customer_type  customer_type NOT NULL DEFAULT 'RETAIL',
  address        TEXT,
  status         customer_status NOT NULL DEFAULT 'LEAD',
  follow_up_date DATE,
  notes          TEXT,
  created_by     INTEGER REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers (status);

-- Follow-up notes log (a customer can have many follow-up notes over time)
CREATE TABLE IF NOT EXISTS customer_notes (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  note        TEXT NOT NULL,
  created_by  INTEGER REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_notes_customer ON customer_notes (customer_id);

-- ============ PRODUCTS ============
CREATE TABLE IF NOT EXISTS products (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(150) NOT NULL,
  sku              VARCHAR(50)  NOT NULL UNIQUE,
  category         VARCHAR(100),
  unit_price       NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  current_stock    INTEGER NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock_alert  INTEGER NOT NULL DEFAULT 0,
  location         VARCHAR(100),
  image_url        TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products (sku);
CREATE INDEX IF NOT EXISTS idx_products_name ON products (LOWER(name));

-- Stock movement log - append-only audit trail
CREATE TABLE IF NOT EXISTS stock_movements (
  id           SERIAL PRIMARY KEY,
  product_id   INTEGER NOT NULL REFERENCES products(id),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  type         movement_type NOT NULL,
  reason       VARCHAR(255),
  reference    VARCHAR(100), -- e.g. challan number, PO number
  created_by   INTEGER REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements (product_id);

-- ============ SALES CHALLANS ============
CREATE TABLE IF NOT EXISTS challans (
  id              SERIAL PRIMARY KEY,
  challan_number  VARCHAR(30) NOT NULL UNIQUE,
  customer_id     INTEGER NOT NULL REFERENCES customers(id),
  status          challan_status NOT NULL DEFAULT 'DRAFT',
  total_quantity  INTEGER NOT NULL DEFAULT 0,
  created_by      INTEGER REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at    TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_challans_customer ON challans (customer_id);
CREATE INDEX IF NOT EXISTS idx_challans_status ON challans (status);

-- Challan line items - stores a PRODUCT SNAPSHOT (name/sku/price at time of sale),
-- not just a foreign key, so historical challans stay accurate even if the
-- product record changes later.
CREATE TABLE IF NOT EXISTS challan_items (
  id                  SERIAL PRIMARY KEY,
  challan_id          INTEGER NOT NULL REFERENCES challans(id) ON DELETE CASCADE,
  product_id          INTEGER NOT NULL REFERENCES products(id),
  product_name_snap   VARCHAR(150) NOT NULL,
  product_sku_snap    VARCHAR(50) NOT NULL,
  unit_price_snap     NUMERIC(12,2) NOT NULL,
  quantity            INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX IF NOT EXISTS idx_challan_items_challan ON challan_items (challan_id);
