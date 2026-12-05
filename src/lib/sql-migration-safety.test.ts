import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), "utf8");
}

const MIGRATION_0009 = readRepoFile(
  "drizzle/migrations/0009_dot_foundation_ventures_and_flags.sql",
);
const MIGRATION_0010 = readRepoFile(
  "drizzle/migrations/0010_security_hardening_and_findr_assets.sql",
);
const ROLLBACK_0010 = readRepoFile(
  "drizzle/rollbacks/0010_security_hardening_and_findr_assets.down.sql",
);
const MIGRATION_0012 = readRepoFile("drizzle/migrations/0012_dot_build_2027_waitlist.sql");
const MIGRATION_0013 = readRepoFile(
  "drizzle/migrations/0013_dot_build_2027_operating_infrastructure.sql",
);
const ROLLBACK_0013 = readRepoFile(
  "drizzle/rollbacks/0013_dot_build_2027_operating_infrastructure.down.sql",
);
const MIGRATION_0014 = readRepoFile(
  "drizzle/migrations/0014_programme_accounting_and_valuation_integrity.sql",
);
const ROLLBACK_0014 = readRepoFile(
  "drizzle/rollbacks/0014_programme_accounting_and_valuation_integrity.down.sql",
);
const MIGRATION_0015 = readRepoFile(
  "drizzle/migrations/0015_platform_integrity_and_security_fixes.sql",
);
const ROLLBACK_0015 = readRepoFile(
  "drizzle/rollbacks/0015_platform_integrity_and_security_fixes.down.sql",
);

// Deterministic test UUIDs
const ADMIN_ID = "00000000-0000-4000-8000-000000000001";
const MODERATOR_ID = "00000000-0000-4000-8000-000000000002";
const SUSPENDED_ADMIN_ID = "00000000-0000-4000-8000-000000000003";
const USER_A = "00000000-0000-4000-8000-000000000011";
const USER_B = "00000000-0000-4000-8000-000000000012";
const USER_C = "00000000-0000-4000-8000-000000000013";
const USER_D = "00000000-0000-4000-8000-000000000014";
const USER_E = "00000000-0000-4000-8000-000000000015";
const USER_F = "00000000-0000-4000-8000-000000000016";
const INVESTOR_ID = "00000000-0000-4000-8000-000000000021";
const SUSPENDED_USER = "00000000-0000-4000-8000-000000000022";

/**
 * Bootstraps an isolated in-memory PostgreSQL instance that mirrors Supabase's
 * auth schema, PostgREST roles (anon, authenticated, service_role), Supabase
 * default public-schema privileges, and pre-0009 DOT baseline tables.
 */
async function createSupabaseHarness(): Promise<PGlite> {
  const db = new PGlite();

  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN NOINHERIT;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN NOINHERIT;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
      END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

    -- Mirror Supabase default privileges in public schema so missing REVOKE/GRANTs are exposed.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

    CREATE TABLE auth.users (
      id uuid PRIMARY KEY,
      email text UNIQUE
    );

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS uuid
    LANGUAGE sql
    STABLE
    AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC, anon, authenticated, service_role;

    CREATE TYPE public.app_role AS ENUM (
      'founder', 'community_leader', 'investor', 'builder',
      'vendor', 'capital_partner', 'moderator', 'admin', 'super_admin'
    );

    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      email text,
      name text,
      verified boolean NOT NULL DEFAULT false,
      suspended boolean NOT NULL DEFAULT false,
      force_password_change boolean NOT NULL DEFAULT false,
      active_role text,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users update own profile" ON public.profiles
      FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
    CREATE POLICY "Users select own profile" ON public.profiles
      FOR SELECT TO authenticated USING (auth.uid() = id);

    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      role public.app_role NOT NULL,
      UNIQUE (user_id, role)
    );
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
    GRANT ALL ON public.user_roles TO service_role;
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users view own roles" ON public.user_roles
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "Users self-assign non-admin role" ON public.user_roles
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND role <> 'admin'::public.app_role);

    -- Legacy pre-0010 is_admin (erroneously included moderator & did not check suspended)
    CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = public
    AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role IN ('admin', 'super_admin', 'moderator')
      );
    $$;
    CREATE POLICY "Admins view all roles" ON public.user_roles
      FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
    CREATE POLICY "Admins manage roles" ON public.user_roles
      FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

    CREATE OR REPLACE FUNCTION public.is_active_member(_user_id uuid)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = public
    AS $$
      SELECT _user_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND NOT p.suspended
      );
    $$;
    REVOKE ALL ON FUNCTION public.is_active_member(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.is_active_member(uuid) TO authenticated, service_role;

    CREATE TABLE public.wallets (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
      balance numeric NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'active',
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE OR REPLACE FUNCTION public.assert_wallet_active(_user_id uuid)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE _st text;
    BEGIN
      SELECT status INTO _st FROM public.wallets WHERE user_id = _user_id;
      IF _st = 'frozen' THEN
        RAISE EXCEPTION 'WALLET_FROZEN';
      END IF;
    END;
    $$;

    CREATE TABLE public.transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      type text NOT NULL,
      amount numeric NOT NULL,
      description text,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE public.founder_profiles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
      bio text,
      vantage_point numeric DEFAULT 0,
      fundability numeric DEFAULT 0,
      investment_readiness numeric DEFAULT 0,
      current_valuation numeric DEFAULT 0,
      potential_valuation numeric DEFAULT 0,
      unicorn_potential numeric DEFAULT 0,
      founder_archetype text
    );
    ALTER TABLE public.founder_profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Founders manage own profile" ON public.founder_profiles
      FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

    CREATE TABLE public.assessments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      score numeric NOT NULL DEFAULT 50,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessments TO authenticated;
    ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users select own assessments" ON public.assessments
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "Users delete own assessments" ON public.assessments
      FOR DELETE TO authenticated USING (auth.uid() = user_id);

    CREATE TABLE public.service_orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      client_id uuid NOT NULL REFERENCES auth.users(id),
      builder_id uuid NOT NULL REFERENCES auth.users(id),
      amount_dot numeric NOT NULL,
      status text NOT NULL DEFAULT 'pending',
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE public.spotlight_campaigns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      venture_name text NOT NULL,
      pitch text NOT NULL,
      package_type text NOT NULL,
      cost_dot numeric NOT NULL,
      status text NOT NULL DEFAULT 'pending',
      target_impressions integer NOT NULL DEFAULT 0,
      impressions integer NOT NULL DEFAULT 0,
      clicks integer NOT NULL DEFAULT 0,
      leads_generated integer NOT NULL DEFAULT 0,
      assigned_team_member text,
      published_content text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    GRANT SELECT, INSERT, UPDATE ON public.spotlight_campaigns TO authenticated;
    GRANT ALL ON public.spotlight_campaigns TO service_role;
    ALTER TABLE public.spotlight_campaigns ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users view own spotlight campaigns" ON public.spotlight_campaigns
      FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "Users insert own spotlight campaigns" ON public.spotlight_campaigns
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Users insert own pending spotlight campaigns" ON public.spotlight_campaigns
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');
    CREATE POLICY "Admins manage all spotlight campaigns" ON public.spotlight_campaigns
      FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

    CREATE OR REPLACE FUNCTION public.charge_spotlight_fee(_user_id uuid, _fee numeric, _package text)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE _bal numeric;
    BEGIN
      IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN RAISE EXCEPTION 'Not allowed'; END IF;
      IF _fee IS NULL OR _fee <= 0 THEN RAISE EXCEPTION 'Invalid fee'; END IF;
      SELECT balance INTO _bal FROM public.wallets WHERE user_id = _user_id FOR UPDATE;
      IF _bal IS NULL OR _bal < _fee THEN RETURN false; END IF;
      UPDATE public.wallets SET balance = balance - _fee, updated_at = now() WHERE user_id = _user_id;
      INSERT INTO public.transactions (user_id, amount, type, description)
        VALUES (_user_id, -_fee, 'spotlight', 'DOT Spotlight campaign fee for ' || _package || ' package');
      RETURN true;
    END;
    $$;
    REVOKE ALL ON FUNCTION public.charge_spotlight_fee(uuid, numeric, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.charge_spotlight_fee(uuid, numeric, text) TO authenticated;
  `);

  // Seed canonical test users, profiles, roles, and wallets
  const users = [
    {
      id: ADMIN_ID,
      email: "admin@dot.test",
      verified: true,
      suspended: false,
      roles: ["admin"],
      balance: 500000,
    },
    {
      id: MODERATOR_ID,
      email: "mod@dot.test",
      verified: true,
      suspended: false,
      roles: ["moderator"],
      balance: 50000,
    },
    {
      id: SUSPENDED_ADMIN_ID,
      email: "susadmin@dot.test",
      verified: true,
      suspended: true,
      roles: ["admin"],
      balance: 50000,
    },
    {
      id: USER_A,
      email: "a@dot.test",
      verified: true,
      suspended: false,
      roles: ["founder"],
      balance: 300000,
    },
    {
      id: USER_B,
      email: "b@dot.test",
      verified: true,
      suspended: false,
      roles: ["builder"],
      balance: 10000,
    },
    {
      id: USER_C,
      email: "c@dot.test",
      verified: true,
      suspended: false,
      roles: ["founder"],
      balance: 50000,
    },
    {
      id: USER_D,
      email: "d@dot.test",
      verified: true,
      suspended: false,
      roles: ["builder"],
      balance: 0,
    },
    {
      id: USER_E,
      email: "e@dot.test",
      verified: true,
      suspended: false,
      roles: ["builder"],
      balance: 0,
    },
    {
      id: USER_F,
      email: "f@dot.test",
      verified: true,
      suspended: false,
      roles: ["builder"],
      balance: 0,
    },
    {
      id: INVESTOR_ID,
      email: "inv@dot.test",
      verified: true,
      suspended: false,
      roles: ["investor"],
      balance: 100000,
    },
    {
      id: SUSPENDED_USER,
      email: "sus@dot.test",
      verified: false,
      suspended: true,
      roles: ["founder"],
      balance: 500000,
    },
  ];

  for (const u of users) {
    await db.query("INSERT INTO auth.users (id, email) VALUES ($1, $2)", [u.id, u.email]);
    await db.query(
      "INSERT INTO public.profiles (id, email, name, verified, suspended) VALUES ($1, $2, $3, $4, $5)",
      [u.id, u.email, u.email.split("@")[0], u.verified, u.suspended],
    );
    await db.query("INSERT INTO public.wallets (user_id, balance) VALUES ($1, $2)", [
      u.id,
      u.balance,
    ]);
    for (const r of u.roles) {
      await db.query(
        "INSERT INTO public.user_roles (user_id, role) VALUES ($1, $2::public.app_role)",
        [u.id, r],
      );
    }
  }

  return db;
}

/**
 * Executes a callback inside a transaction impersonating a Supabase PostgREST role
 * (`anon`, `authenticated`, or `service_role`) and optional JWT subject (`auth.uid()`).
 */
async function asRole<T>(
  db: PGlite,
  role: "anon" | "authenticated" | "service_role",
  userId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  await db.exec("BEGIN");
  try {
    await db.exec(`SET LOCAL ROLE ${role}`);
    await db.query("SELECT set_config('request.jwt.claim.role', $1, true)", [role]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    const result = await fn();
    await db.exec("COMMIT");
    return result;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

describe("0014 — Programme accounting aggregation (Cartesian join fan-out)", () => {
  it("reproduces the original join fan-out defect and verifies exact totals + unique counts after fix", async () => {
    const db = await createSupabaseHarness();
    try {
      await db.exec(MIGRATION_0009);
      await db.exec(MIGRATION_0010);
      await db.exec(MIGRATION_0012);
      await db.exec(MIGRATION_0013);
      await db.exec(MIGRATION_0014);

      // Look up seeded programme & component IDs
      const progs = await db.query<{ id: string; programme_key: string }>(
        "SELECT id, programme_key FROM public.dot_programmes",
      );
      const dotBuildId = progs.rows.find((r) => r.programme_key === "dot_build_2027")!.id;
      const networkId = progs.rows.find((r) => r.programme_key === "builder_dev_network")!.id;

      const comps = await db.query<{ id: string; component_key: string }>(
        "SELECT id, component_key FROM public.dot_programme_package_components",
      );
      const compEdu = comps.rows.find((r) => r.component_key === "dot_build_education")!.id;
      const compGriot = comps.rows.find((r) => r.component_key === "griot_ai_premium")!.id;
      const compNetEdu = comps.rows.find(
        (r) => r.component_key === "network_builder_education",
      )!.id;

      // Seed 5 enrollments in dot_build_2027 (3 active, 1 waitlisted, 1 withdrawn)
      // and 3 enrollments in builder_dev_network (2 active [USER_A overlaps!], 1 applied [USER_D overlaps pipeline])
      const enrollA_db = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'active') RETURNING id",
          [dotBuildId, USER_A],
        )
      ).rows[0]!.id;
      const enrollB_db = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'admitted') RETURNING id",
          [dotBuildId, USER_B],
        )
      ).rows[0]!.id;
      const enrollC_db = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'completed') RETURNING id",
          [dotBuildId, USER_C],
        )
      ).rows[0]!.id;
      await db.query(
        "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'waitlisted')",
        [dotBuildId, USER_D],
      );
      await db.query(
        "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'withdrawn')",
        [dotBuildId, USER_E],
      );

      const enrollA_net = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'active') RETURNING id",
          [networkId, USER_A],
        )
      ).rows[0]!.id;
      const enrollF_net = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'active') RETURNING id",
          [networkId, USER_F],
        )
      ).rows[0]!.id;
      await db.query(
        "INSERT INTO public.dot_programme_enrollments (programme_id, user_id, enrollment_status) VALUES ($1, $2, 'applied')",
        [networkId, USER_D],
      );

      // Seed multiple entitlements:
      // dot_build_2027: 2 delivered ($10,000 + $10,000 = $20,000), 1 allocated, 1 activated, 1 revoked
      await db.query(
        `INSERT INTO public.dot_programme_entitlements
          (programme_id, enrollment_id, component_id, user_id, entitlement_status, stated_value_snapshot_usd)
         VALUES
          ($1, $2, $3, $4, 'delivered', 10000),
          ($1, $5, $3, $6, 'delivered', 10000),
          ($1, $2, $7, $4, 'allocated', NULL),
          ($1, $5, $7, $6, 'activated', NULL),
          ($1, $8, $3, $9, 'revoked', 10000)`,
        [
          dotBuildId,
          enrollA_db,
          compEdu,
          USER_A,
          enrollB_db,
          USER_B,
          compGriot,
          enrollC_db,
          USER_C,
        ],
      );

      // builder_dev_network: 1 delivered ($5,000), 1 allocated ($5,000)
      await db.query(
        `INSERT INTO public.dot_programme_entitlements
          (programme_id, enrollment_id, component_id, user_id, entitlement_status, stated_value_snapshot_usd)
         VALUES
          ($1, $2, $3, $4, 'delivered', 5000),
          ($1, $5, $3, $6, 'allocated', 5000)`,
        [networkId, enrollA_net, compNetEdu, USER_A, enrollF_net, USER_F],
      );

      // 1. REPRODUCE ORIGINAL DEFECT (exact pre-fix SQL joining both child tables on programme_id)
      const buggyRes = await db.query<{
        programme_key: string;
        delivered_stated_value_usd: string;
        entitlements_delivered: string;
      }>(`
        SELECT
          p.programme_key,
          COALESCE(SUM(ent.stated_value_snapshot_usd) FILTER (
            WHERE ent.entitlement_status = 'delivered'
          ), 0) AS delivered_stated_value_usd,
          COUNT(ent.id) FILTER (WHERE ent.entitlement_status = 'delivered') AS entitlements_delivered
        FROM public.dot_programmes p
        LEFT JOIN public.dot_programme_enrollments e ON e.programme_id = p.id
        LEFT JOIN public.dot_programme_entitlements ent ON ent.programme_id = p.id
        GROUP BY p.id
      `);
      const buggyDb = buggyRes.rows.find((r) => r.programme_key === "dot_build_2027")!;
      const buggyNet = buggyRes.rows.find((r) => r.programme_key === "builder_dev_network")!;
      // Original SQL multiplied $20,000 x 5 enrollments = $100,000 and 2 delivered x 5 = 10!
      expect(Number(buggyDb.delivered_stated_value_usd)).toBe(100000);
      expect(Number(buggyDb.entitlements_delivered)).toBe(10);
      // Original SQL multiplied $5,000 x 3 enrollments = $15,000 and 1 delivered x 3 = 3!
      expect(Number(buggyNet.delivered_stated_value_usd)).toBe(15000);
      expect(Number(buggyNet.entitlements_delivered)).toBe(3);

      // 2. VERIFY CORRECTED VIEW (dot_programme_accounting_summary) as admin
      const fixedRows = await asRole(db, "authenticated", ADMIN_ID, async () => {
        return (
          await db.query<{
            programme_key: string;
            active_participant_count: string;
            pipeline_applicant_count: string;
            delivered_stated_value_usd: string;
            entitlements_allocated: string;
            entitlements_activated: string;
            entitlements_delivered: string;
            entitlements_suspended_or_revoked: string;
          }>("SELECT * FROM public.dot_programme_accounting_summary")
        ).rows;
      });

      const fixedDb = fixedRows.find((r) => r.programme_key === "dot_build_2027")!;
      expect(Number(fixedDb.active_participant_count)).toBe(3);
      expect(Number(fixedDb.pipeline_applicant_count)).toBe(1);
      expect(Number(fixedDb.delivered_stated_value_usd)).toBe(20000);
      expect(Number(fixedDb.entitlements_allocated)).toBe(1);
      expect(Number(fixedDb.entitlements_activated)).toBe(1);
      expect(Number(fixedDb.entitlements_delivered)).toBe(2);
      expect(Number(fixedDb.entitlements_suspended_or_revoked)).toBe(1);

      const fixedNet = fixedRows.find((r) => r.programme_key === "builder_dev_network")!;
      expect(Number(fixedNet.active_participant_count)).toBe(2);
      expect(Number(fixedNet.pipeline_applicant_count)).toBe(1);
      expect(Number(fixedNet.delivered_stated_value_usd)).toBe(5000);
      expect(Number(fixedNet.entitlements_allocated)).toBe(1);
      expect(Number(fixedNet.entitlements_activated)).toBe(0);
      expect(Number(fixedNet.entitlements_delivered)).toBe(1);
      expect(Number(fixedNet.entitlements_suspended_or_revoked)).toBe(0);

      // 3. VERIFY INDEPENDENT CROSS-PROGRAMME UNIQUE-PERSON COUNTS
      const uniqueSummary = await asRole(db, "authenticated", ADMIN_ID, async () => {
        return (
          await db.query<{
            gross_active_enrollments: string;
            unique_active_individuals: string;
            overlap_active_individuals: string;
            unique_pipeline_applicants: string;
            total_delivered_stated_value_usd: string;
            total_entitlements_delivered: string;
          }>("SELECT * FROM public.dot_programme_unique_participant_summary")
        ).rows[0]!;
      });
      expect(Number(uniqueSummary.gross_active_enrollments)).toBe(5);
      expect(Number(uniqueSummary.unique_active_individuals)).toBe(4); // A, B, C, F (A not double-counted)
      expect(Number(uniqueSummary.overlap_active_individuals)).toBe(1); // A
      expect(Number(uniqueSummary.unique_pipeline_applicants)).toBe(1); // D deduplicated across both
      expect(Number(uniqueSummary.total_delivered_stated_value_usd)).toBe(25000);
      expect(Number(uniqueSummary.total_entitlements_delivered)).toBe(3);

      // 4. VERIFY security_invoker scoping & anon denial
      const userBView = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query<{
            programme_key: string;
            active_participant_count: string;
            delivered_stated_value_usd: string;
          }>(
            "SELECT programme_key, active_participant_count, delivered_stated_value_usd FROM public.dot_programme_accounting_summary",
          )
        ).rows;
      });
      const userBDb = userBView.find((r) => r.programme_key === "dot_build_2027")!;
      expect(Number(userBDb.active_participant_count)).toBe(1);
      expect(Number(userBDb.delivered_stated_value_usd)).toBe(10000);

      await expect(
        asRole(db, "anon", null, () =>
          db.query("SELECT * FROM public.dot_programme_accounting_summary"),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "anon", null, () =>
          db.query("SELECT * FROM public.dot_programme_unique_participant_summary"),
        ),
      ).rejects.toThrow(/permission denied/i);

      // 5. VERIFY ROLLBACK SCRIPT
      await db.exec(ROLLBACK_0014);
      const afterRollback = await db.query<{ exists: boolean }>(
        "SELECT to_regclass('public.dot_programme_accounting_summary') IS NOT NULL AS exists",
      );
      expect(afterRollback.rows[0]!.exists).toBe(false);
    } finally {
      await db.close();
    }
  }, 30_000);
});

describe("0013 — Audit log immutability (dot_build_audit_log)", () => {
  it("reproduces mutability of unguarded audit table, then enforces append-only immutability across SQL and API roles", async () => {
    const db = await createSupabaseHarness();
    try {
      // 1. REPRODUCE ORIGINAL DEFECT: table created without immutability triggers & with GRANT ALL
      await db.exec(`
        CREATE TABLE public.dot_build_audit_log_legacy (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          action text NOT NULL,
          reason text
        );
        GRANT ALL ON public.dot_build_audit_log_legacy TO service_role;
      `);
      const legacyId = (
        await db.query<{ id: string }>(
          "INSERT INTO public.dot_build_audit_log_legacy (action, reason) VALUES ('payment.verified', 'orig') RETURNING id",
        )
      ).rows[0]!.id;
      await asRole(db, "service_role", null, async () => {
        await db.query(
          "UPDATE public.dot_build_audit_log_legacy SET reason = 'tampered' WHERE id = $1",
          [legacyId],
        );
        await db.query("DELETE FROM public.dot_build_audit_log_legacy WHERE id = $1", [legacyId]);
      });
      const remainingLegacy = await db.query<{ cnt: string }>(
        "SELECT count(*) AS cnt FROM public.dot_build_audit_log_legacy",
      );
      expect(Number(remainingLegacy.rows[0]!.cnt)).toBe(0);

      // 2. APPLY ACTUAL CORRECTED 0009 -> 0010 -> 0012 -> 0013 MIGRATIONS
      await db.exec(MIGRATION_0009);
      await db.exec(MIGRATION_0010);
      await db.exec(MIGRATION_0012);
      await db.exec(MIGRATION_0013);

      // Legitimate server-side INSERT via service_role works
      const auditRowId = await asRole(db, "service_role", null, async () => {
        const res = await db.query<{ id: string }>(
          `INSERT INTO public.dot_build_audit_log (actor_user_id, action, entity_type, reason)
           VALUES ($1, 'application.admitted', 'dot_build_application', 'Approved by committee')
           RETURNING id`,
          [ADMIN_ID],
        );
        return res.rows[0]!.id;
      });
      expect(auditRowId).toBeTruthy();

      // Authorized admin SELECT works
      const adminRows = await asRole(db, "authenticated", ADMIN_ID, async () => {
        return (
          await db.query<{ id: string; reason: string }>(
            "SELECT id, reason FROM public.dot_build_audit_log",
          )
        ).rows;
      });
      expect(adminRows).toHaveLength(1);
      expect(adminRows[0]!.reason).toBe("Approved by committee");

      // Non-admin authenticated SELECT returns 0 rows
      const userRows = await asRole(db, "authenticated", USER_A, async () => {
        return (await db.query("SELECT * FROM public.dot_build_audit_log")).rows;
      });
      expect(userRows).toHaveLength(0);

      // Moderator is NOT admin after 0010 -> sees 0 audit rows
      const modRows = await asRole(db, "authenticated", MODERATOR_ID, async () => {
        return (await db.query("SELECT * FROM public.dot_build_audit_log")).rows;
      });
      expect(modRows).toHaveLength(0);

      // Anonymous access denied completely
      await expect(
        asRole(db, "anon", null, () => db.query("SELECT * FROM public.dot_build_audit_log")),
      ).rejects.toThrow(/permission denied/i);

      // Authenticated non-admin AND authenticated admin cannot INSERT, UPDATE, DELETE, or TRUNCATE
      for (const actor of [USER_A, ADMIN_ID]) {
        await expect(
          asRole(db, "authenticated", actor, () =>
            db.query(
              "INSERT INTO public.dot_build_audit_log (action, entity_type) VALUES ('forged.event', 'test')",
            ),
          ),
        ).rejects.toThrow(/permission denied/i);

        await expect(
          asRole(db, "authenticated", actor, () =>
            db.query("UPDATE public.dot_build_audit_log SET reason = 'rewritten' WHERE id = $1", [
              auditRowId,
            ]),
          ),
        ).rejects.toThrow(/permission denied/i);

        await expect(
          asRole(db, "authenticated", actor, () =>
            db.query("DELETE FROM public.dot_build_audit_log WHERE id = $1", [auditRowId]),
          ),
        ).rejects.toThrow(/permission denied/i);

        await expect(
          asRole(db, "authenticated", actor, () => db.query("TRUNCATE public.dot_build_audit_log")),
        ).rejects.toThrow(/permission denied/i);
      }

      // service_role cannot UPDATE, DELETE, or TRUNCATE (revoked grants + triggers)
      await expect(
        asRole(db, "service_role", null, () =>
          db.query("UPDATE public.dot_build_audit_log SET reason = 'tampered' WHERE id = $1", [
            auditRowId,
          ]),
        ),
      ).rejects.toThrow(/permission denied|append-only/i);

      await expect(
        asRole(db, "service_role", null, () =>
          db.query("DELETE FROM public.dot_build_audit_log WHERE id = $1", [auditRowId]),
        ),
      ).rejects.toThrow(/permission denied|append-only/i);

      await expect(
        asRole(db, "service_role", null, () => db.query("TRUNCATE public.dot_build_audit_log")),
      ).rejects.toThrow(/permission denied|append-only/i);

      // Direct superuser SQL UPDATE, DELETE, and TRUNCATE are ALL blocked by triggers
      await expect(
        db.query("UPDATE public.dot_build_audit_log SET reason = 'direct-sql' WHERE id = $1", [
          auditRowId,
        ]),
      ).rejects.toThrow(/append-only/i);

      await expect(
        db.query("DELETE FROM public.dot_build_audit_log WHERE id = $1", [auditRowId]),
      ).rejects.toThrow(/append-only/i);

      await expect(db.exec("TRUNCATE public.dot_build_audit_log")).rejects.toThrow(/append-only/i);

      // Deleting a user who acted in the audit log does not fail or erase actor_user_id history
      await db.query("DELETE FROM auth.users WHERE id = $1", [USER_E]);
      const eAuditId = await asRole(db, "service_role", null, async () => {
        return (
          await db.query<{ id: string }>(
            `INSERT INTO public.dot_build_audit_log (actor_user_id, action, entity_type, reason)
             VALUES ($1, 'waitlist.reviewed', 'dot_build_waitlist', 'Pre-delete actor test')
             RETURNING id`,
            [USER_D],
          )
        ).rows[0]!.id;
      });
      await db.query("DELETE FROM auth.users WHERE id = $1", [USER_D]);
      const preservedActor = await db.query<{ actor_user_id: string }>(
        "SELECT actor_user_id FROM public.dot_build_audit_log WHERE id = $1",
        [eAuditId],
      );
      expect(preservedActor.rows[0]!.actor_user_id).toBe(USER_D);

      // Verify original row survived completely unaltered
      const intact = await db.query<{ reason: string }>(
        "SELECT reason FROM public.dot_build_audit_log WHERE id = $1",
        [auditRowId],
      );
      expect(intact.rows[0]!.reason).toBe("Approved by committee");

      // 3. VERIFY ROLLBACK SCRIPT
      await db.exec(ROLLBACK_0013);
      const afterRollback = await db.query<{ exists: boolean }>(
        "SELECT to_regclass('public.dot_build_audit_log') IS NOT NULL AS exists",
      );
      expect(afterRollback.rows[0]!.exists).toBe(false);
    } finally {
      await db.close();
    }
  }, 30_000);
});

describe("0010 — Spotlight RPC overload elimination & server-authoritative pricing", () => {
  it("reproduces the dual-overload / client-price-bypass vulnerability before 0010 fix", async () => {
    const db = await createSupabaseHarness();
    try {
      await db.exec(MIGRATION_0009);

      // Install the pre-fix 0010 overload signature alongside 0009's 5-arg overload
      await db.exec(`
        CREATE OR REPLACE FUNCTION public.create_spotlight_campaign_atomic(
          _venture_name text,
          _package_type text,
          _cost_dot numeric,
          _target_impressions integer,
          _campaign_assets jsonb DEFAULT '{}'::jsonb
        )
        RETURNS uuid
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = public, pg_temp
        AS $$
        DECLARE _id uuid;
        BEGIN
          INSERT INTO public.spotlight_campaigns (
            user_id, venture_name, package_type, cost_dot, target_impressions, campaign_assets, status
          ) VALUES (auth.uid(), _venture_name, _package_type, 20000, 100000, _campaign_assets, 'pending')
          RETURNING id INTO _id;
          RETURN _id;
        END;
        $$;
      `);

      // Two conflicting overloads coexist simultaneously!
      const overloads = await db.query<{ cnt: string }>(
        "SELECT count(*) AS cnt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'create_spotlight_campaign_atomic'",
      );
      expect(Number(overloads.rows[0]!.cnt)).toBe(2);

      // Exploit: authenticated user invokes 0009's 5-arg overload and buys Premium for 1 DOT!
      const exploited = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ package_type: string; cost_dot: string; target_impressions: number }>(
            "SELECT package_type, cost_dot, target_impressions FROM public.create_spotlight_campaign_atomic('ExploitCo', 'Cheap ad', 'Premium', 1, 9999999)",
          )
        ).rows[0]!;
      });
      expect(exploited.package_type).toBe("Premium");
      expect(Number(exploited.cost_dot)).toBe(1);
      expect(exploited.target_impressions).toBe(9999999);

      // Meanwhile the pre-fix 0010 overload crashes because column campaign_assets does not exist
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT public.create_spotlight_campaign_atomic('BrokenCo', 'Standard', 20000, 100000, '{}'::jsonb)",
          ),
        ),
      ).rejects.toThrow(/campaign_assets/i);
    } finally {
      await db.close();
    }
  });

  it("enforces a single unambiguous 3-arg server-authoritative RPC and blocks client price/insert bypasses", async () => {
    const db = await createSupabaseHarness();
    try {
      await db.exec(MIGRATION_0009);
      await db.exec(MIGRATION_0010);

      // Exactly ONE overload remains in pg_proc
      const procs = await db.query<{ args: string }>(
        `SELECT pg_get_function_identity_arguments(p.oid) AS args
         FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = 'create_spotlight_campaign_atomic'`,
      );
      expect(procs.rows).toHaveLength(1);
      expect(procs.rows[0]!.args).toBe("_venture_name text, _pitch text, _package_type text");

      // Legacy 5-arg overloads no longer exist -> client cannot pass _cost_dot or _target_impressions
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('ExploitCo', 'Pitch', 'Premium', 1, 9999999)",
          ),
        ),
      ).rejects.toThrow(/does not exist/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT public.create_spotlight_campaign_atomic('ExploitCo', 'Standard', 1, 9999999, '{}'::jsonb)",
          ),
        ),
      ).rejects.toThrow(/does not exist/i);

      // Anonymous callers cannot execute RPC
      await expect(
        asRole(db, "anon", null, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('X', 'Pitch', 'Starter')",
          ),
        ),
      ).rejects.toThrow(/permission denied/i);

      // Direct client INSERT into spotlight_campaigns is blocked (both policies dropped + grant revoked)
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            `INSERT INTO public.spotlight_campaigns (user_id, venture_name, pitch, package_type, cost_dot, target_impressions)
             VALUES ($1, 'FreeAd', 'Bypass', 'Premium', 0, 999999)`,
            [USER_A],
          ),
        ),
      ).rejects.toThrow(/permission denied/i);

      // Direct client execution of charge_spotlight_fee is revoked
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("SELECT public.charge_spotlight_fee($1, 10, 'Starter')", [USER_A]),
        ),
      ).rejects.toThrow(/permission denied/i);

      // Valid Starter / Growth / Premium calls charge canonical DOT amounts & impressions atomically
      const starter = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{
            venture_name: string;
            pitch: string;
            package_type: string;
            cost_dot: string;
            target_impressions: number;
            status: string;
          }>(
            "SELECT venture_name, pitch, package_type, cost_dot, target_impressions, status FROM public.create_spotlight_campaign_atomic('  Kora Grid  ', '  Solar microgrids  ', 'Starter')",
          )
        ).rows[0]!;
      });
      expect(starter).toEqual({
        venture_name: "Kora Grid",
        pitch: "Solar microgrids",
        package_type: "Starter",
        cost_dot: "20000",
        target_impressions: 10000,
        status: "pending",
      });

      const growth = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ cost_dot: string; target_impressions: number }>(
            "SELECT cost_dot, target_impressions FROM public.create_spotlight_campaign_atomic('Kora Grid', 'Growth pitch', 'Growth')",
          )
        ).rows[0]!;
      });
      expect(Number(growth.cost_dot)).toBe(50000);
      expect(growth.target_impressions).toBe(30000);

      const premium = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ cost_dot: string; target_impressions: number }>(
            "SELECT cost_dot, target_impressions FROM public.create_spotlight_campaign_atomic('Kora Grid', 'Premium pitch', 'Premium')",
          )
        ).rows[0]!;
      });
      expect(Number(premium.cost_dot)).toBe(200000);
      expect(premium.target_impressions).toBe(150000);

      // Wallet balance: 300,000 - 20,000 - 50,000 - 200,000 = 30,000
      const balAfter = await db.query<{ balance: string }>(
        "SELECT balance FROM public.wallets WHERE user_id = $1",
        [USER_A],
      );
      expect(Number(balAfter.rows[0]!.balance)).toBe(30000);

      // Insufficient funds rolls back cleanly
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('Kora Grid', 'Too expensive', 'Growth')",
          ),
        ),
      ).rejects.toThrow(/INSUFFICIENT_FUNDS/);

      // Invalid package ('Standard' removed), blank pitch, and suspended user all rejected
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('Kora Grid', 'Pitch', 'Standard')",
          ),
        ),
      ).rejects.toThrow(/Invalid Spotlight package type/);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('Kora Grid', '   ', 'Starter')",
          ),
        ),
      ).rejects.toThrow(/Invalid campaign pitch/);

      await expect(
        asRole(db, "authenticated", SUSPENDED_USER, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('Banned', 'Pitch', 'Starter')",
          ),
        ),
      ).rejects.toThrow(/Not authorized/);

      // Verify server caller no longer passes client-controlled pricing/impressions parameters
      const callerSrc = readRepoFile("src/lib/spotlight.functions.ts");
      expect(callerSrc).toContain('"create_spotlight_campaign_atomic"');
      expect(callerSrc).not.toContain("_cost_dot");
      expect(callerSrc).not.toContain("_target_impressions");
    } finally {
      await db.close();
    }
  });
});

describe("0010 — Least-privilege RLS grants, policies, sequences, and RPC permissions", () => {
  it("reproduces pre-fix 0010 missing table grants, TRUNCATE exposure, self-publish, and enquiry forgery", async () => {
    const db = await createSupabaseHarness();
    try {
      // Simulate original 0010 Part 2 tables created WITHOUT REVOKE/GRANT and with broad FOR ALL policies
      await db.exec(`
        CREATE TABLE public.legacy_findr_assets (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_id uuid NOT NULL REFERENCES auth.users(id),
          lifecycle_status text NOT NULL DEFAULT 'draft',
          verification_status text NOT NULL DEFAULT 'unverified'
        );
        ALTER TABLE public.legacy_findr_assets ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "broad_owner" ON public.legacy_findr_assets
          FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

        CREATE TABLE public.legacy_notifications (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES auth.users(id),
          title text NOT NULL,
          read_at timestamptz
        );
        ALTER TABLE public.legacy_notifications ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "broad_notif_sel" ON public.legacy_notifications
          FOR SELECT TO authenticated USING (auth.uid() = user_id);
        CREATE POLICY "broad_notif_upd" ON public.legacy_notifications
          FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
      `);

      // Under Supabase default privileges, anon inherited ALL including TRUNCATE & SELECT!
      const anonPriv = await db.query<{ sel: boolean; trunc: boolean }>(
        `SELECT
          has_table_privilege('anon', 'public.legacy_notifications', 'SELECT') AS sel,
          has_table_privilege('anon', 'public.legacy_notifications', 'TRUNCATE') AS trunc`,
      );
      expect(anonPriv.rows[0]).toEqual({ sel: true, trunc: true });

      // Authenticated user inherited TRUNCATE (which bypasses PostgreSQL RLS!)
      const authTrunc = await db.query<{ trunc: boolean }>(
        "SELECT has_table_privilege('authenticated', 'public.legacy_notifications', 'TRUNCATE') AS trunc",
      );
      expect(authTrunc.rows[0]!.trunc).toBe(true);

      // Owner could self-publish and forge aurion_verified under broad FOR ALL policy
      const forged = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ lifecycle_status: string; verification_status: string }>(
            `INSERT INTO public.legacy_findr_assets (owner_id, lifecycle_status, verification_status)
             VALUES ($1, 'published', 'aurion_verified')
             RETURNING lifecycle_status, verification_status`,
            [USER_A],
          )
        ).rows[0]!;
      });
      expect(forged).toEqual({
        lifecycle_status: "published",
        verification_status: "aurion_verified",
      });

      // Notification recipient could rewrite notification title under table-wide UPDATE grant
      const nId = (
        await db.query<{ id: string }>(
          "INSERT INTO public.legacy_notifications (user_id, title) VALUES ($1, 'Real Alert') RETURNING id",
          [USER_A],
        )
      ).rows[0]!.id;
      await asRole(db, "authenticated", USER_A, async () => {
        await db.query(
          "UPDATE public.legacy_notifications SET title = 'Spoofed Title' WHERE id = $1",
          [nId],
        );
      });
      const tampered = await db.query<{ title: string }>(
        "SELECT title FROM public.legacy_notifications WHERE id = $1",
        [nId],
      );
      expect(tampered.rows[0]!.title).toBe("Spoofed Title");
    } finally {
      await db.close();
    }
  });

  it("enforces least-privilege table grants, RLS isolation, governance triggers, and RPC permissions across anon, authenticated, and admin", async () => {
    const db = await createSupabaseHarness();
    try {
      await db.exec(MIGRATION_0009);
      await db.exec(MIGRATION_0010);

      // Seed a published venture owned by USER_A, a milestone, an assessment, a founder profile, and a delivered service order
      const ventureId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.ventures (slug, owner_id, name, lifecycle_status)
           VALUES ('kora-grid', $1, 'Kora Grid', 'published') RETURNING id`,
          [USER_A],
        )
      ).rows[0]!.id;
      await db.query(
        `INSERT INTO public.venture_members (venture_id, user_id, role, can_edit, can_manage_team, can_submit, status)
         VALUES ($1, $2, 'owner', true, true, true, 'active')`,
        [ventureId, USER_A],
      );

      await db.query("INSERT INTO public.assessments (user_id, score) VALUES ($1, 88)", [USER_A]);
      await db.query(
        "INSERT INTO public.founder_profiles (user_id, bio, vantage_point) VALUES ($1, 'Builder', 72)",
        [USER_A],
      );
      const deliveredOrderId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.service_orders (client_id, builder_id, amount_dot, status)
           VALUES ($1, $2, 5000, 'delivered') RETURNING id`,
          [USER_A, USER_B],
        )
      ).rows[0]!.id;

      // 0. Verify zero unexpected sequences on 0010 Part 2 tables (UUID PKs)
      const seqs = await db.query<{ sequencename: string }>(
        `SELECT sequencename FROM pg_sequences
         WHERE schemaname = 'public'
           AND sequencename ~ '^(venture_milestones|findr_asset_listings|findr_watchlist|findr_enquiries|notifications)_'`,
      );
      expect(seqs.rows).toHaveLength(0);

      // 1. ANONYMOUS ROLE — verify ZERO privileges on protected tables & RPCs
      const anonForbiddenTables = [
        "user_roles",
        "spotlight_campaigns",
        "ventures",
        "venture_milestones",
        "findr_asset_listings",
        "findr_watchlist",
        "findr_enquiries",
        "notifications",
      ];
      for (const tbl of anonForbiddenTables) {
        const privs = await db.query<{
          sel: boolean;
          ins: boolean;
          upd: boolean;
          del: boolean;
          trunc: boolean;
        }>(
          `SELECT
            has_table_privilege('anon', $1, 'SELECT') AS sel,
            has_table_privilege('anon', $1, 'INSERT') AS ins,
            has_table_privilege('anon', $1, 'UPDATE') AS upd,
            has_table_privilege('anon', $1, 'DELETE') AS del,
            has_table_privilege('anon', $1, 'TRUNCATE') AS trunc`,
          [`public.${tbl}`],
        );
        expect(privs.rows[0], `anon must have zero privileges on ${tbl}`).toEqual({
          sel: false,
          ins: false,
          upd: false,
          del: false,
          trunc: false,
        });
      }

      // Authenticated MUST NEVER hold TRUNCATE on any 0010 table (TRUNCATE bypasses RLS!)
      for (const tbl of [...anonForbiddenTables, "assessments", "founder_profiles"]) {
        const truncPriv = await db.query<{ trunc: boolean }>(
          "SELECT has_table_privilege('authenticated', $1, 'TRUNCATE') AS trunc",
          [`public.${tbl}`],
        );
        expect(truncPriv.rows[0]!.trunc, `authenticated must not hold TRUNCATE on ${tbl}`).toBe(
          false,
        );
      }

      // 2. is_admin() excludes moderator and suspended admin, and is revoked from anon
      await expect(
        asRole(db, "anon", null, () => db.query("SELECT public.is_admin($1)", [ADMIN_ID])),
      ).rejects.toThrow(/permission denied/i);

      const adminChecks = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ ok_admin: boolean; ok_mod: boolean; ok_sus: boolean }>(
            "SELECT public.is_admin($1) AS ok_admin, public.is_admin($2) AS ok_mod, public.is_admin($3) AS ok_sus",
            [ADMIN_ID, MODERATOR_ID, SUSPENDED_ADMIN_ID],
          )
        ).rows[0]!;
      });
      expect(adminChecks).toEqual({ ok_admin: true, ok_mod: false, ok_sus: false });

      // 3. user_roles & assessments & founder_profiles hardening
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query(
            "INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'admin'::public.app_role)",
            [USER_B],
          ),
        ),
      ).rejects.toThrow(/row-level security/i);

      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query("DELETE FROM public.user_roles WHERE user_id = $1", [USER_B]),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("DELETE FROM public.assessments WHERE user_id = $1", [USER_A]),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("UPDATE public.founder_profiles SET vantage_point = 999 WHERE user_id = $1", [
            USER_A,
          ]),
        ),
      ).rejects.toThrow(/AVA score columns are system-managed/i);

      // 4. venture_milestones — editor CRUD, non-member visibility, admin access
      const milestoneId = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ id: string }>(
            `INSERT INTO public.venture_milestones (venture_id, title, visibility, created_by)
             VALUES ($1, 'Pilot launched', 'investor', $2) RETURNING id`,
            [ventureId, USER_A],
          )
        ).rows[0]!.id;
      });
      // Non-member non-investor USER_B cannot see investor-only milestone
      const userBMilestones = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query("SELECT * FROM public.venture_milestones WHERE id = $1", [milestoneId])
        ).rows;
      });
      expect(userBMilestones).toHaveLength(0);
      // Verified investor CAN see published venture's investor milestone
      const invMilestones = await asRole(db, "authenticated", INVESTOR_ID, async () => {
        return (
          await db.query("SELECT * FROM public.venture_milestones WHERE id = $1", [milestoneId])
        ).rows;
      });
      expect(invMilestones).toHaveLength(1);
      // Non-editor USER_B cannot insert a milestone
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query(
            `INSERT INTO public.venture_milestones (venture_id, title, created_by)
             VALUES ($1, 'Forged milestone', $2)`,
            [ventureId, USER_B],
          ),
        ),
      ).rejects.toThrow(/row-level security/i);

      // 5. findr_asset_listings — owner draft allowed, self-publish/verification forgery blocked, admin publish allowed
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            `INSERT INTO public.findr_asset_listings
              (owner_id, slug, title, asset_category, lifecycle_status, verification_status)
             VALUES ($1, 'forged-yard', 'Forged Yard', 'real_estate', 'published', 'aurion_verified')`,
            [USER_A],
          ),
        ),
      ).rejects.toThrow(/row-level security/i);

      const assetId = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ id: string }>(
            `INSERT INTO public.findr_asset_listings
              (owner_id, slug, title, asset_category, lifecycle_status, verification_status, visibility_tier)
             VALUES ($1, 'ogun-yard', 'Ogun Yard', 'real_estate', 'draft', 'dossier_submitted', 'investor')
             RETURNING id`,
            [USER_A],
          )
        ).rows[0]!.id;
      });

      // Owner cannot self-publish via UPDATE
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "UPDATE public.findr_asset_listings SET lifecycle_status = 'published' WHERE id = $1",
            [assetId],
          ),
        ),
      ).rejects.toThrow(/Only admins may approve, publish/i);

      // Owner cannot forge aurion_verified badge via UPDATE
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "UPDATE public.findr_asset_listings SET verification_status = 'aurion_verified' WHERE id = $1",
            [assetId],
          ),
        ),
      ).rejects.toThrow(/Verification badges can only be set by admins/i);

      // Admin CAN publish and verify the listing
      await asRole(db, "authenticated", ADMIN_ID, async () => {
        await db.query(
          `UPDATE public.findr_asset_listings
           SET lifecycle_status = 'published', verification_status = 'dot_reviewed', published_at = now()
           WHERE id = $1`,
          [assetId],
        );
      });
      // Non-investor USER_B cannot see investor-tier listing; verified investor CAN
      const bAssets = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query("SELECT id FROM public.findr_asset_listings WHERE id = $1", [assetId])
        ).rows;
      });
      expect(bAssets).toHaveLength(0);
      const invAssets = await asRole(db, "authenticated", INVESTOR_ID, async () => {
        return (
          await db.query("SELECT id FROM public.findr_asset_listings WHERE id = $1", [assetId])
        ).rows;
      });
      expect(invAssets).toHaveLength(1);

      // 6. findr_watchlist — own CRUD only, isolated from other users
      await asRole(db, "authenticated", USER_A, async () => {
        await db.query(
          "INSERT INTO public.findr_watchlist (user_id, listing_type, listing_id) VALUES ($1, 'asset', $2)",
          [USER_A, assetId],
        );
      });
      const bWatchlist = await asRole(db, "authenticated", USER_B, async () => {
        return (await db.query("SELECT * FROM public.findr_watchlist")).rows;
      });
      expect(bWatchlist).toHaveLength(0);

      // 7. findr_enquiries — sender cannot forge response, recipient can respond, DELETE revoked, admin can inspect
      const enquiryId = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query<{ id: string }>(
            `INSERT INTO public.findr_enquiries
              (sender_id, recipient_id, listing_type, listing_id, listing_title, message)
             VALUES ($1, $2, 'asset', $3, 'Ogun Yard', 'Requesting full title dossier and site visit details.')
             RETURNING id`,
            [USER_B, USER_A, assetId],
          )
        ).rows[0]!.id;
      });

      // Sender blocked from forging response_note or status='responded'
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query(
            "UPDATE public.findr_enquiries SET status = 'responded', response_note = 'Fake approval' WHERE id = $1",
            [enquiryId],
          ),
        ),
      ).rejects.toThrow(/only recipients may respond/i);

      // Recipient can legitimately respond
      await asRole(db, "authenticated", USER_A, async () => {
        await db.query(
          "UPDATE public.findr_enquiries SET status = 'responded', response_note = 'Dossier shared.', responded_at = now() WHERE id = $1",
          [enquiryId],
        );
      });

      // Recipient cannot rewrite sender's original message
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "UPDATE public.findr_enquiries SET message = 'Altered history message' WHERE id = $1",
            [enquiryId],
          ),
        ),
      ).rejects.toThrow(/envelope fields are immutable/i);

      // DELETE is revoked for authenticated
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query("DELETE FROM public.findr_enquiries WHERE id = $1", [enquiryId]),
        ),
      ).rejects.toThrow(/permission denied/i);

      // Unrelated third party USER_C sees 0 rows; admin sees the enquiry
      const cEnquiries = await asRole(db, "authenticated", USER_C, async () => {
        return (await db.query("SELECT id FROM public.findr_enquiries WHERE id = $1", [enquiryId]))
          .rows;
      });
      expect(cEnquiries).toHaveLength(0);
      const adminEnquiries = await asRole(db, "authenticated", ADMIN_ID, async () => {
        return (await db.query("SELECT id FROM public.findr_enquiries WHERE id = $1", [enquiryId]))
          .rows;
      });
      expect(adminEnquiries).toHaveLength(1);

      // 8. notifications — service_role inserts, owner reads & updates read_at ONLY, cannot forge title/insert/delete
      const notifId = await asRole(db, "service_role", null, async () => {
        return (
          await db.query<{ id: string }>(
            `INSERT INTO public.notifications (user_id, category, title, body)
             VALUES ($1, 'security', 'Security Alert', 'Password changed') RETURNING id`,
            [USER_A],
          )
        ).rows[0]!.id;
      });

      // Owner can mark read_at
      await asRole(db, "authenticated", USER_A, async () => {
        await db.query("UPDATE public.notifications SET read_at = now() WHERE id = $1", [notifId]);
      });

      // Owner CANNOT rewrite title, INSERT fake notification, or DELETE notification
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("UPDATE public.notifications SET title = 'Spoofed' WHERE id = $1", [notifId]),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "INSERT INTO public.notifications (user_id, title, body) VALUES ($1, 'Fake', 'Body')",
            [USER_A],
          ),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("DELETE FROM public.notifications WHERE id = $1", [notifId]),
        ),
      ).rejects.toThrow(/permission denied/i);

      // Other user USER_B cannot see USER_A's notifications
      const bNotifs = await asRole(db, "authenticated", USER_B, async () => {
        return (await db.query("SELECT id FROM public.notifications WHERE id = $1", [notifId]))
          .rows;
      });
      expect(bNotifs).toHaveLength(0);

      // 9. Ventures draft vs published isolation & RPC permissions (charge_revaluation_fee & cancel_service_order)
      const draftVentureId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.ventures (slug, owner_id, name, lifecycle_status)
           VALUES ('stealth-co', $1, 'Stealth Co', 'draft') RETURNING id`,
          [USER_A],
        )
      ).rows[0]!.id;
      await expect(
        asRole(db, "anon", null, () => db.query("SELECT id FROM public.ventures")),
      ).rejects.toThrow(/permission denied/i);
      const bVentures = await asRole(db, "authenticated", USER_B, async () => {
        return (await db.query<{ id: string }>("SELECT id FROM public.ventures")).rows.map(
          (r) => r.id,
        );
      });
      expect(bVentures).toContain(ventureId);
      expect(bVentures).not.toContain(draftVentureId);
      const susVentures = await asRole(db, "authenticated", SUSPENDED_USER, async () => {
        return (await db.query("SELECT id FROM public.ventures")).rows;
      });
      expect(susVentures).toHaveLength(0);

      // charge_revaluation_fee revoked from anon & authenticated, rejects <= 0 even as service_role
      await expect(
        asRole(db, "anon", null, () =>
          db.query("SELECT public.charge_revaluation_fee($1, 100)", [USER_A]),
        ),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("SELECT public.charge_revaluation_fee($1, -500)", [USER_A]),
        ),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        asRole(db, "service_role", null, () =>
          db.query("SELECT public.charge_revaluation_fee($1, -500)", [USER_A]),
        ),
      ).rejects.toThrow(/strictly positive/i);

      // cancel_service_order revoked from anon, blocks client post-delivery cancel, allows admin
      await expect(
        asRole(db, "anon", null, () =>
          db.query("SELECT public.cancel_service_order($1)", [deliveredOrderId]),
        ),
      ).rejects.toThrow(/permission denied/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("SELECT public.cancel_service_order($1)", [deliveredOrderId]),
        ),
      ).rejects.toThrow(/Delivered orders cannot be cancelled directly/i);

      await asRole(db, "authenticated", ADMIN_ID, async () => {
        await db.query("SELECT public.cancel_service_order($1)", [deliveredOrderId]);
      });
      const cancelledOrder = await db.query<{ status: string }>(
        "SELECT status FROM public.service_orders WHERE id = $1",
        [deliveredOrderId],
      );
      expect(cancelledOrder.rows[0]!.status).toBe("cancelled");

      // 10. Rollback 0010 removes Part 2 tables & triggers cleanly while keeping Part 1 hardening intact
      await db.exec(ROLLBACK_0010);
      for (const tbl of [
        "venture_milestones",
        "findr_asset_listings",
        "findr_watchlist",
        "findr_enquiries",
        "notifications",
      ]) {
        const exists = await db.query<{ ok: boolean }>("SELECT to_regclass($1) IS NOT NULL AS ok", [
          `public.${tbl}`,
        ]);
        expect(exists.rows[0]!.ok).toBe(false);
      }
      // Part 1 Spotlight RPC remains intact after Part 2 rollback
      const rpcAfterRollback = await db.query<{ cnt: string }>(
        "SELECT count(*) AS cnt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'create_spotlight_campaign_atomic'",
      );
      expect(Number(rpcAfterRollback.rows[0]!.cnt)).toBe(1);
    } finally {
      await db.close();
    }
  }, 30_000);
});

describe("0015 — Platform integrity, transfer holds, paywalls, and forced-password unblock", () => {
  it("enforces forced-password RPC, venture child-table locks, pending transfer holds, event paywall, and store catalog redaction", async () => {
    const db = await createSupabaseHarness();
    try {
      await db.exec(MIGRATION_0009);
      await db.exec(MIGRATION_0010);

      // Add baseline tables touched by 0015 (transfer_requests, events, event_registrations, store_items, store_orders)
      await db.exec(`
        CREATE TABLE public.transfer_requests (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          sender_id uuid NOT NULL REFERENCES auth.users(id),
          recipient_id uuid NOT NULL REFERENCES auth.users(id),
          amount numeric NOT NULL,
          status text NOT NULL DEFAULT 'pending',
          created_at timestamptz NOT NULL DEFAULT now()
        );
        REVOKE ALL ON public.transfer_requests FROM PUBLIC, anon, authenticated;
        GRANT SELECT ON public.transfer_requests TO authenticated;
        GRANT ALL ON public.transfer_requests TO service_role;
        ALTER TABLE public.transfer_requests ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Sender reads own transfer requests" ON public.transfer_requests
          FOR SELECT TO authenticated USING (auth.uid() = sender_id);

        CREATE TABLE public.events (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          title text NOT NULL,
          dot_cost integer NOT NULL DEFAULT 0,
          capacity integer NOT NULL DEFAULT 100,
          created_at timestamptz NOT NULL DEFAULT now()
        );
        REVOKE ALL ON public.events FROM PUBLIC, anon, authenticated;
        GRANT SELECT ON public.events TO authenticated;
        GRANT ALL ON public.events TO service_role;

        CREATE TABLE public.event_registrations (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          event_id uuid NOT NULL REFERENCES public.events(id),
          user_id uuid NOT NULL REFERENCES auth.users(id),
          attended boolean NOT NULL DEFAULT false,
          created_at timestamptz NOT NULL DEFAULT now(),
          UNIQUE (event_id, user_id)
        );
        REVOKE ALL ON public.event_registrations FROM PUBLIC, anon, authenticated;
        GRANT SELECT, INSERT, DELETE ON public.event_registrations TO authenticated;
        GRANT ALL ON public.event_registrations TO service_role;
        ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Users register themselves" ON public.event_registrations
          FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
        CREATE POLICY "Users view own registrations" ON public.event_registrations
          FOR SELECT TO authenticated USING (auth.uid() = user_id);

        CREATE TABLE public.store_items (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          vendor_id uuid NOT NULL REFERENCES auth.users(id),
          title text NOT NULL,
          description text NOT NULL,
          category text NOT NULL,
          price_dot numeric NOT NULL DEFAULT 0,
          file_url text,
          download_instructions text,
          is_active boolean NOT NULL DEFAULT true,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        );
        REVOKE ALL ON public.store_items FROM PUBLIC, anon, authenticated;
        GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_items TO authenticated;
        GRANT ALL ON public.store_items TO service_role;
        ALTER TABLE public.store_items ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Active items are viewable" ON public.store_items
          FOR SELECT TO authenticated USING (is_active OR vendor_id = auth.uid());

        CREATE TABLE public.store_orders (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          item_id uuid NOT NULL REFERENCES public.store_items(id),
          buyer_id uuid NOT NULL REFERENCES auth.users(id),
          vendor_id uuid NOT NULL REFERENCES auth.users(id),
          amount_dot numeric NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        );
        REVOKE ALL ON public.store_orders FROM PUBLIC, anon, authenticated;
        GRANT SELECT ON public.store_orders TO authenticated;
        GRANT ALL ON public.store_orders TO service_role;
        ALTER TABLE public.store_orders ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "Users view own store orders" ON public.store_orders
          FOR SELECT TO authenticated USING (buyer_id = auth.uid() OR vendor_id = auth.uid());
      `);

      // Apply 0015
      await db.exec(MIGRATION_0015);

      // 1. Forced temporary password completion: direct client UPDATE blocked, RPC succeeds
      await db.query("UPDATE public.profiles SET force_password_change = true WHERE id = $1", [
        USER_A,
      ]);
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("UPDATE public.profiles SET force_password_change = false WHERE id = $1", [
            USER_A,
          ]),
        ),
      ).rejects.toThrow(/Protected account security flags/i);

      const cleared = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ ok: boolean }>("SELECT public.complete_forced_password_change() AS ok")
        ).rows[0]!.ok;
      });
      expect(cleared).toBe(true);
      const profAfter = await db.query<{ force_password_change: boolean }>(
        "SELECT force_password_change FROM public.profiles WHERE id = $1",
        [USER_A],
      );
      expect(profAfter.rows[0]!.force_password_change).toBe(false);

      // 2. Venture child-table RLS: anon revoked, parent visibility_config enforced, submitted lifecycle locked
      const lockedVentureId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.ventures (slug, owner_id, name, lifecycle_status, visibility_config)
           VALUES ('locked-co', $1, 'Locked Co', 'published', '{"traction":"investor","documents":"private"}'::jsonb)
           RETURNING id`,
          [USER_A],
        )
      ).rows[0]!.id;
      await db.query(
        `INSERT INTO public.venture_members (venture_id, user_id, role, can_edit, status)
         VALUES ($1, $2, 'owner', true, 'active')`,
        [lockedVentureId, USER_A],
      );
      await db.query(
        `INSERT INTO public.venture_metrics (venture_id, period_label, visibility, created_by)
         VALUES ($1, 'Q1 2027', 'public', $2)`,
        [lockedVentureId, USER_A],
      );
      await db.query(
        `INSERT INTO public.venture_documents (venture_id, doc_type, title, external_url, visibility, uploaded_by)
         VALUES ($1, 'pitch_deck', 'Secret Deck', 'https://example.com/deck.pdf', 'public', $2)`,
        [lockedVentureId, USER_A],
      );

      // Anon has zero table privileges on venture_metrics & venture_documents
      await expect(
        asRole(db, "anon", null, () => db.query("SELECT * FROM public.venture_metrics")),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        asRole(db, "anon", null, () => db.query("SELECT * FROM public.venture_documents")),
      ).rejects.toThrow(/permission denied/i);

      // Even though item visibility='public', parent visibility_config.traction='investor' blocks regular USER_B,
      // allows verified INVESTOR_ID; and visibility_config.documents='private' blocks even verified INVESTOR_ID!
      const bMetrics = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query("SELECT id FROM public.venture_metrics WHERE venture_id = $1", [
            lockedVentureId,
          ])
        ).rows;
      });
      expect(bMetrics).toHaveLength(0);

      const invMetrics = await asRole(db, "authenticated", INVESTOR_ID, async () => {
        return (
          await db.query("SELECT id FROM public.venture_metrics WHERE venture_id = $1", [
            lockedVentureId,
          ])
        ).rows;
      });
      expect(invMetrics).toHaveLength(1);

      const invDocs = await asRole(db, "authenticated", INVESTOR_ID, async () => {
        return (
          await db.query("SELECT id FROM public.venture_documents WHERE venture_id = $1", [
            lockedVentureId,
          ])
        ).rows;
      });
      expect(invDocs).toHaveLength(0);

      // Owner cannot insert metric/document/milestone while venture is 'published' (locked)
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            `INSERT INTO public.venture_metrics (venture_id, period_label, visibility, created_by)
             VALUES ($1, 'Tampered', 'public', $2)`,
            [lockedVentureId, USER_A],
          ),
        ),
      ).rejects.toThrow(/row-level security/i);

      // 3. Pending transfer hold enforcement + recipient visibility + suspended finance admin block
      await db.query("UPDATE public.wallets SET balance = 25000 WHERE user_id = $1", [USER_A]);
      const reqId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.transfer_requests (sender_id, recipient_id, amount, status)
           VALUES ($1, $2, 10000, 'pending') RETURNING id`,
          [USER_A, USER_B],
        )
      ).rows[0]!.id;

      // Recipient USER_B can now see incoming transfer request
      const incoming = await asRole(db, "authenticated", USER_B, async () => {
        return (await db.query("SELECT id FROM public.transfer_requests WHERE id = $1", [reqId]))
          .rows;
      });
      expect(incoming).toHaveLength(1);

      // Available balance is 25,000 - 10,000 hold = 15,000 -> Starter Spotlight (20,000) & spend_dot(16,000) MUST fail!
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("SELECT public.spend_dot(16000, 'Double-spend attempt')"),
        ),
      ).rejects.toThrow(/Insufficient available DOT balance/i);

      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query(
            "SELECT * FROM public.create_spotlight_campaign_atomic('Kora', 'Pitch', 'Starter')",
          ),
        ),
      ).rejects.toThrow(/INSUFFICIENT_FUNDS/);

      // Suspended admin is rejected by is_finance_admin
      const finChecks = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ ok_admin: boolean; ok_sus: boolean }>(
            "SELECT public.is_finance_admin($1) AS ok_admin, public.is_finance_admin($2) AS ok_sus",
            [ADMIN_ID, SUSPENDED_ADMIN_ID],
          )
        ).rows[0]!;
      });
      expect(finChecks).toEqual({ ok_admin: true, ok_sus: false });

      // 4. Atomic event registration paywall
      const paidEventId = (
        await db.query<{ id: string }>(
          "INSERT INTO public.events (title, dot_cost, capacity) VALUES ('Investor AMA', 5000, 1) RETURNING id",
        )
      ).rows[0]!.id;

      // Direct PostgREST INSERT bypass on paid event is blocked by RLS
      await expect(
        asRole(db, "authenticated", USER_A, () =>
          db.query("INSERT INTO public.event_registrations (event_id, user_id) VALUES ($1, $2)", [
            paidEventId,
            USER_A,
          ]),
        ),
      ).rejects.toThrow(/row-level security/i);

      // Atomic RPC succeeds and debits 5,000 DOT (leaving 20,000 balance / 10,000 available)
      const regId = await asRole(db, "authenticated", USER_A, async () => {
        return (
          await db.query<{ id: string }>("SELECT public.register_for_event_atomic($1) AS id", [
            paidEventId,
          ])
        ).rows[0]!.id;
      });
      expect(regId).toBeTruthy();

      // Second user blocked by capacity=1
      await db.query("UPDATE public.wallets SET balance = 50000 WHERE user_id = $1", [USER_B]);
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query("SELECT public.register_for_event_atomic($1)", [paidEventId]),
        ),
      ).rejects.toThrow(/reached capacity/i);

      // 5. DOT Store paywall redaction & atomic purchase
      const paidItemId = (
        await db.query<{ id: string }>(
          `INSERT INTO public.store_items (vendor_id, title, description, category, price_dot, file_url, download_instructions)
           VALUES ($1, 'Pro Deck', 'Investor deck template', 'Template', 3000, 'https://example.com/secret.pdf', 'Password: 123')
           RETURNING id`,
          [USER_C],
        )
      ).rows[0]!.id;

      // Direct table SELECT returns 0 rows to non-buyer USER_B
      const directLeak = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query("SELECT file_url FROM public.store_items WHERE id = $1", [paidItemId])
        ).rows;
      });
      expect(directLeak).toHaveLength(0);

      // get_store_catalog returns metadata with file_url & instructions REDACTED pre-purchase
      const prePurchase = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query<{
            id: string;
            is_purchased: boolean;
            file_url: string | null;
            download_instructions: string | null;
          }>(
            "SELECT id, is_purchased, file_url, download_instructions FROM public.get_store_catalog()",
          )
        ).rows.find((r) => r.id === paidItemId)!;
      });
      expect(prePurchase).toEqual({
        id: paidItemId,
        is_purchased: false,
        file_url: null,
        download_instructions: null,
      });

      // Atomic purchase succeeds and unlocks file_url & download_instructions
      await asRole(db, "authenticated", USER_B, async () => {
        await db.query("SELECT public.purchase_store_item($1)", [paidItemId]);
      });

      const postPurchase = await asRole(db, "authenticated", USER_B, async () => {
        return (
          await db.query<{
            id: string;
            is_purchased: boolean;
            file_url: string | null;
            download_instructions: string | null;
          }>(
            "SELECT id, is_purchased, file_url, download_instructions FROM public.get_store_catalog()",
          )
        ).rows.find((r) => r.id === paidItemId)!;
      });
      expect(postPurchase).toEqual({
        id: paidItemId,
        is_purchased: true,
        file_url: "https://example.com/secret.pdf",
        download_instructions: "Password: 123",
      });

      // Duplicate purchase rejected
      await expect(
        asRole(db, "authenticated", USER_B, () =>
          db.query("SELECT public.purchase_store_item($1)", [paidItemId]),
        ),
      ).rejects.toThrow(/already purchased/i);

      // 6. Verify 0015 rollback runs cleanly
      await db.exec(ROLLBACK_0015);
    } finally {
      await db.close();
    }
  }, 30_000);
});
