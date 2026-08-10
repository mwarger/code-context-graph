import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * TinyDesk schema — intentionally small stack for graph demos.
 * Tables: users, teams, tickets, comments, tags, ticketTags, auditEvents
 */
export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    teamId: v.id("teams"),
    avatarColor: v.string(),
  }).index("by_team", ["teamId"]),

  teams: defineTable({
    name: v.string(),
    slug: v.string(),
  }).index("by_slug", ["slug"]),

  tickets: defineTable({
    title: v.string(),
    description: v.string(),
    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("resolved"),
      v.literal("closed"),
    ),
    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high"),
      v.literal("urgent"),
    ),
    teamId: v.id("teams"),
    assigneeId: v.optional(v.id("users")),
    reporterId: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_team", ["teamId"])
    .index("by_status", ["status"])
    .index("by_assignee", ["assigneeId"]),

  comments: defineTable({
    ticketId: v.id("tickets"),
    authorId: v.id("users"),
    body: v.string(),
    createdAt: v.number(),
  }).index("by_ticket", ["ticketId"]),

  tags: defineTable({
    name: v.string(),
    color: v.string(),
  }).index("by_name", ["name"]),

  ticketTags: defineTable({
    ticketId: v.id("tickets"),
    tagId: v.id("tags"),
  })
    .index("by_ticket", ["ticketId"])
    .index("by_tag", ["tagId"]),

  auditEvents: defineTable({
    ticketId: v.id("tickets"),
    actorId: v.id("users"),
    kind: v.union(
      v.literal("status_change"),
      v.literal("assignment"),
      v.literal("created"),
    ),
    fromValue: v.optional(v.string()),
    toValue: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_ticket", ["ticketId"]),
});
