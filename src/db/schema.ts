import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  unique,
  index,
} from "drizzle-orm/pg-core";

export type Permissions = Record<string, boolean>;

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("member"), // super | member
  active: boolean("active").notNull().default(true),
  profileCompleted: boolean("profile_completed").notNull().default(false),
  firstName: text("first_name"),
  lastName: text("last_name"),
  // Sensitive personal data: AES-256-GCM encrypted at rest
  birthDateEnc: text("birth_date_enc"),
  phoneEnc: text("phone_enc"),
  nationalIdEnc: text("national_id_enc"),
  permissions: jsonb("permissions").$type<Permissions>().notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at"),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  username: text("username"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  details: text("details"),
  ip: text("ip"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  content: text("content").default(""),
  href: text("href").default(""),
  slug: text("slug"),
  icon: text("icon").default("page"),
  parentId: integer("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug"),
  description: text("description").default(""),
  parentId: integer("parent_id"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const media = pgTable(
  "media",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(), // image | video | file
    scope: text("scope").notNull().default("library"), // gallery | report | cover | poster | file | logo | library
    originalName: text("original_name").notNull(),
    mime: text("mime").notNull(),
    ext: text("ext").notNull(),
    size: bigint("size", { mode: "number" }).notNull().default(0),
    processedSize: bigint("processed_size", { mode: "number" }).default(0),
    width: integer("width"),
    height: integer("height"),
    duration: integer("duration"),
    status: text("status").notNull().default("ready"), // processing | ready | failed
    statusNote: text("status_note"),
    compressed: boolean("compressed").notNull().default(false),
    hasDisplay: boolean("has_display").notNull().default(false),
    hasThumb: boolean("has_thumb").notNull().default(false),
    hasPoster: boolean("has_poster").notNull().default(false),
    hasVideo: boolean("has_video").notNull().default(false),
    allowDownload: boolean("allow_download").notNull().default(false),
    title: text("title"),
    cropMode: text("crop_mode").notNull().default("center"),
    published: boolean("published").notNull().default(true),
    uploaderId: integer("uploader_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("media_kind_idx").on(t.kind, t.scope)]
);

export const posters = pgTable("posters", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  mediaId: text("media_id").notNull(),
  link: text("link").default(""),
  active: boolean("active").notNull().default(true),
  status: text("status").notNull().default("published"),
  authorId: integer("author_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  categoryId: integer("category_id"),
  allowDownload: boolean("allow_download").notNull().default(false),
  status: text("status").notNull().default("published"), // published | draft | pending
  cropMode: text("crop_mode").notNull().default("center"),
  publisherId: integer("publisher_id"), // CONFIDENTIAL - never exposed publicly
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const reportItems = pgTable(
  "report_items",
  {
    id: serial("id").primaryKey(),
    reportId: integer("report_id").notNull(),
    mediaId: text("media_id").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    caption: text("caption").default(""),
  },
  (t) => [index("report_items_report_idx").on(t.reportId)]
);

export const articles = pgTable("articles", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("article"), // text | article | narration | story | book | file
  title: text("title").notNull(),
  description: text("description").default(""),
  body: text("body").default(""),
  coverMediaId: text("cover_media_id"),
  fileMediaId: text("file_media_id"),
  categoryId: integer("category_id"),
  allowDownload: boolean("allow_download").notNull().default(false),
  status: text("status").notNull().default("published"),
  publisherId: integer("publisher_id"), // CONFIDENTIAL
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const lives = pgTable("lives", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  scheduledAt: timestamp("scheduled_at"),
  status: text("status").notNull().default("scheduled"), // active | ended | scheduled
  enabled: boolean("enabled").notNull().default(true),
  streamCode: text("stream_code"), // PRIVATE
  streamUrl: text("stream_url"), // PRIVATE (ingest / server URL)
  playbackUrl: text("playback_url"), // public player URL (HLS / mp4 / embed)
  shareLink: text("share_link"),
  coverMediaId: text("cover_media_id"),
  publisherId: integer("publisher_id"),
  notifiedAt: timestamp("notified_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  active: boolean("active").notNull().default(true),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const pushDeliveries = pgTable(
  "push_deliveries",
  {
    id: serial("id").primaryKey(),
    liveId: integer("live_id").notNull(),
    subscriptionId: integer("subscription_id").notNull(),
    sentAt: timestamp("sent_at").notNull().defaultNow(),
  },
  (t) => [unique("push_delivery_unique").on(t.liveId, t.subscriptionId)]
);

export const pageViews = pgTable(
  "page_views",
  {
    id: serial("id").primaryKey(),
    path: text("path").notNull(),
    kind: text("kind"), // report | article | live | page
    refId: integer("ref_id"),
    visitor: text("visitor").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("page_views_kind_idx").on(t.kind, t.refId), index("page_views_date_idx").on(t.createdAt)]
);
