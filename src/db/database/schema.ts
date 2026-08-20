import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  numeric,
  integer,
  real,
  boolean,
  jsonb,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { defineRelations } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const payoutTypeEnum = pgEnum("payout_type", [
  "CPL",
  "CPA",
  "CPI",
  "CPS",
  "CPC",
]);

export const offerStatusEnum = pgEnum("offer_status", [
  "ACTIVE",
  "PAUSED",
  "EXPIRED",
]);

export const trafficSourceEnum = pgEnum("traffic_source", [
  "META",
  "GOOGLE",
  "TIKTOK",
  "YOUTUBE",
  "ORGANIC",
]);

export const campaignStatusEnum = pgEnum("campaign_status", [
  "DRAFT",
  "REVIEW",
  "READY",
  "PUBLISHED",
  "RUNNING",
  "PAUSED",
  "COMPLETED",
]);

export const conversionStatusEnum = pgEnum("conversion_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const integrationProviderEnum = pgEnum("integration_provider", [
  "META",
  "GOOGLE",
  "TIKTOK",
  "AFFILIATE_NETWORK",
]);

export const integrationStatusEnum = pgEnum("integration_status", [
  "CONNECTED",
  "DISCONNECTED",
  "ERROR",
]);

// ---------------------------------------------------------------------------
// Users & Auth
// ---------------------------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique_idx").on(table.email)]
);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Integrations
// ---------------------------------------------------------------------------

export const integrations = pgTable("integrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  provider: integrationProviderEnum("provider").notNull(),
  status: integrationStatusEnum("status").notNull().default("DISCONNECTED"),
  // Never store raw access_token / api_key / secret. This column holds
  // ciphertext produced by lib/auth/crypto.ts (AES-256-GCM).
  encryptedCredentials: text("encrypted_credentials").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Affiliate networks / advertisers / offers
// ---------------------------------------------------------------------------

export const affiliateNetworks = pgTable("affiliate_networks", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  // Base URL for the network's official API - never a scrape target.
  apiBaseUrl: text("api_base_url"),
  integrationId: uuid("integration_id").references(() => integrations.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const advertisers = pgTable("advertisers", {
  id: uuid("id").primaryKey().defaultRandom(),
  networkId: uuid("network_id")
    .notNull()
    .references(() => affiliateNetworks.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const offers = pgTable("offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  networkId: uuid("network_id")
    .notNull()
    .references(() => affiliateNetworks.id, { onDelete: "cascade" }),
  advertiserId: uuid("advertiser_id").references(() => advertisers.id, {
    onDelete: "set null",
  }),

  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull().default(""),

  category: varchar("category", { length: 120 }),
  vertical: varchar("vertical", { length: 120 }),

  payout: numeric("payout", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("IDR"),
  payoutType: payoutTypeEnum("payout_type").notNull(),

  geo: jsonb("geo").$type<string[]>().notNull().default([]),
  device: jsonb("device").$type<string[]>().notNull().default([]),
  allowedTraffic: jsonb("allowed_traffic")
    .$type<string[]>()
    .notNull()
    .default([]),
  forbiddenTraffic: jsonb("forbidden_traffic")
    .$type<string[]>()
    .notNull()
    .default([]),

  trackingUrl: text("tracking_url"),
  landingUrl: text("landing_url"),

  status: offerStatusEnum("status").notNull().default("ACTIVE"),

  // Cached 0-100 score from lib/offers/scoring.ts. Recalculated on sync.
  score: real("score"),
  conversionRate: real("conversion_rate"),
  epc: numeric("epc", { precision: 12, scale: 2 }),

  startAt: timestamp("start_at", { withTimezone: true }),
  endAt: timestamp("end_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Campaigns
// ---------------------------------------------------------------------------

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  offerId: uuid("offer_id")
    .notNull()
    .references(() => offers.id, { onDelete: "restrict" }),

  name: varchar("name", { length: 255 }).notNull(),

  trafficSource: trafficSourceEnum("traffic_source").notNull(),

  budget: numeric("budget", { precision: 14, scale: 2 }).notNull(),
  dailyBudget: numeric("daily_budget", { precision: 14, scale: 2 }),
  currency: varchar("currency", { length: 3 }).notNull().default("IDR"),

  targetCountries: jsonb("target_countries")
    .$type<string[]>()
    .notNull()
    .default([]),

  status: campaignStatusEnum("status").notNull().default("DRAFT"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Landing pages & tracking links
// ---------------------------------------------------------------------------

export const landingPages = pgTable(
  "landing_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 160 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    // Structured sections: hero, problem, solution, benefits, features,
    // social proof, faq, cta (see blueprint section 18).
    content: jsonb("content")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("landing_pages_slug_unique_idx").on(table.slug),
  ]
);

export const trackingLinks = pgTable(
  "tracking_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 32 }).notNull(),
    destinationUrl: text("destination_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tracking_links_code_unique_idx").on(table.code),
  ]
);

// ---------------------------------------------------------------------------
// Clicks & conversions
// ---------------------------------------------------------------------------

export const clicks = pgTable("clicks", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  trackingCode: varchar("tracking_code", { length: 32 }).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true })
    .notNull()
    .defaultNow(),
  // Minimal footprint on purpose - no IP, no raw device fingerprint.
  referrer: text("referrer"),
  userAgent: text("user_agent"),
  country: varchar("country", { length: 2 }),
  device: varchar("device", { length: 40 }),
});

export const conversions = pgTable("conversions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clickId: uuid("click_id").references(() => clicks.id, {
    onDelete: "set null",
  }),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  payout: numeric("payout", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("IDR"),
  status: conversionStatusEnum("status").notNull().default("PENDING"),
  convertedAt: timestamp("converted_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Ad stats (imported from advertising platform APIs)
// ---------------------------------------------------------------------------

export const adStats = pgTable("ad_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  date: timestamp("date", { withTimezone: true, mode: "date" }).notNull(),
  impressions: integer("impressions").notNull().default(0),
  clicks: integer("clicks").notNull().default(0),
  spend: numeric("spend", { precision: 14, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Automation
// ---------------------------------------------------------------------------

export const automationRules = pgTable("automation_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  // e.g. { "metric": "roi", "operator": "<", "value": -20 }
  condition: jsonb("condition").$type<Record<string, unknown>>().notNull(),
  // e.g. { "type": "PAUSE_CAMPAIGN" } or { "type": "INCREASE_DAILY_BUDGET", "percent": 20 }
  action: jsonb("action").$type<Record<string, unknown>>().notNull(),
  cooldownMinutes: integer("cooldown_minutes").notNull().default(60),
  maxApplications: integer("max_applications"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const automationLogs = pgTable("automation_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  ruleId: uuid("rule_id")
    .notNull()
    .references(() => automationRules.id, { onDelete: "cascade" }),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  actionTaken: varchar("action_taken", { length: 120 }).notNull(),
  details: jsonb("details")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  triggeredAt: timestamp("triggered_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Webhooks & audit
// ---------------------------------------------------------------------------

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: varchar("provider", { length: 60 }).notNull(),
    // Idempotency key supplied by the sender (or derived) so retries never
    // create duplicate conversions.
    idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    signatureValid: boolean("signature_valid").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("webhook_events_idempotency_unique_idx").on(
      table.provider,
      table.idempotencyKey
    ),
  ]
);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  action: varchar("action", { length: 120 }).notNull(),
  entityType: varchar("entity_type", { length: 60 }).notNull(),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Relations (Drizzle v1 — defineRelations API)
// ---------------------------------------------------------------------------
// Semua relasi didefinisikan terpusat di sini, bukan lagi tersebar dengan
// relations() per tabel seperti di Drizzle v0.x.

const schema = {
  users,
  sessions,
  integrations,
  affiliateNetworks,
  advertisers,
  offers,
  campaigns,
  landingPages,
  trackingLinks,
  clicks,
  conversions,
  adStats,
  automationRules,
  automationLogs,
  webhookEvents,
  auditLogs,
};

export const relations = defineRelations(schema, (r) => ({
  users: {
    sessions: r.many.sessions(),
    integrations: r.many.integrations(),
    affiliateNetworks: r.many.affiliateNetworks(),
    campaigns: r.many.campaigns(),
    auditLogs: r.many.auditLogs(),
  },

  sessions: {
    user: r.one.users({
      from: r.sessions.userId,
      to: r.users.id,
    }),
  },

  integrations: {
    user: r.one.users({
      from: r.integrations.userId,
      to: r.users.id,
    }),
  },

  affiliateNetworks: {
    user: r.one.users({
      from: r.affiliateNetworks.userId,
      to: r.users.id,
    }),
    integration: r.one.integrations({
      from: r.affiliateNetworks.integrationId,
      to: r.integrations.id,
    }),
    advertisers: r.many.advertisers(),
    offers: r.many.offers(),
  },

  advertisers: {
    network: r.one.affiliateNetworks({
      from: r.advertisers.networkId,
      to: r.affiliateNetworks.id,
    }),
    offers: r.many.offers(),
  },

  offers: {
    network: r.one.affiliateNetworks({
      from: r.offers.networkId,
      to: r.affiliateNetworks.id,
    }),
    advertiser: r.one.advertisers({
      from: r.offers.advertiserId,
      to: r.advertisers.id,
    }),
    campaigns: r.many.campaigns(),
  },

  campaigns: {
    user: r.one.users({
      from: r.campaigns.userId,
      to: r.users.id,
    }),
    offer: r.one.offers({
      from: r.campaigns.offerId,
      to: r.offers.id,
    }),
    landingPages: r.many.landingPages(),
    trackingLinks: r.many.trackingLinks(),
    clicks: r.many.clicks(),
    conversions: r.many.conversions(),
    adStats: r.many.adStats(),
    automationRules: r.many.automationRules(),
  },

  landingPages: {
    campaign: r.one.campaigns({
      from: r.landingPages.campaignId,
      to: r.campaigns.id,
    }),
  },

  trackingLinks: {
    campaign: r.one.campaigns({
      from: r.trackingLinks.campaignId,
      to: r.campaigns.id,
    }),
  },

  clicks: {
    campaign: r.one.campaigns({
      from: r.clicks.campaignId,
      to: r.campaigns.id,
    }),
    conversions: r.many.conversions(),
  },

  conversions: {
    click: r.one.clicks({
      from: r.conversions.clickId,
      to: r.clicks.id,
    }),
    campaign: r.one.campaigns({
      from: r.conversions.campaignId,
      to: r.campaigns.id,
    }),
  },

  adStats: {
    campaign: r.one.campaigns({
      from: r.adStats.campaignId,
      to: r.campaigns.id,
    }),
  },

  automationRules: {
    campaign: r.one.campaigns({
      from: r.automationRules.campaignId,
      to: r.campaigns.id,
    }),
    logs: r.many.automationLogs(),
  },

  automationLogs: {
    rule: r.one.automationRules({
      from: r.automationLogs.ruleId,
      to: r.automationRules.id,
    }),
    campaign: r.one.campaigns({
      from: r.automationLogs.campaignId,
      to: r.campaigns.id,
    }),
  },

  auditLogs: {
    user: r.one.users({
      from: r.auditLogs.userId,
      to: r.users.id,
    }),
  },
}));