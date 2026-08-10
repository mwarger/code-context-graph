import { mutation } from "./_generated/server";

/** Idempotent-ish demo seed for local Convex. */
export const run = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("teams").first();
    if (existing) {
      return { skipped: true, reason: "already seeded" };
    }

    const platform = await ctx.db.insert("teams", {
      name: "Platform",
      slug: "platform",
    });
    const support = await ctx.db.insert("teams", {
      name: "Support",
      slug: "support",
    });

    const alice = await ctx.db.insert("users", {
      name: "Alice Chen",
      email: "alice@example.com",
      teamId: platform,
      avatarColor: "#3b82f6",
    });
    const bob = await ctx.db.insert("users", {
      name: "Bob Rivera",
      email: "bob@example.com",
      teamId: support,
      avatarColor: "#10b981",
    });
    const cara = await ctx.db.insert("users", {
      name: "Cara Nguyen",
      email: "cara@example.com",
      teamId: support,
      avatarColor: "#f59e0b",
    });

    const bug = await ctx.db.insert("tags", { name: "bug", color: "#ef4444" });
    const ux = await ctx.db.insert("tags", { name: "ux", color: "#8b5cf6" });
    await ctx.db.insert("tags", { name: "billing", color: "#06b6d4" });

    const now = Date.now();
    const t1 = await ctx.db.insert("tickets", {
      title: "Status badge hard to read on dark theme",
      description:
        "The resolved status uses a low-contrast green. Agents often land here first.",
      status: "open",
      priority: "medium",
      teamId: platform,
      assigneeId: alice,
      reporterId: bob,
      createdAt: now - 86_400_000,
      updatedAt: now - 3_600_000,
    });
    const t2 = await ctx.db.insert("tickets", {
      title: "Cannot reassign ticket across teams",
      description: "Assignment mutation should validate team membership.",
      status: "in_progress",
      priority: "high",
      teamId: support,
      assigneeId: cara,
      reporterId: bob,
      createdAt: now - 172_800_000,
      updatedAt: now - 7_200_000,
    });
    await ctx.db.insert("tickets", {
      title: "Export audit trail CSV",
      description: "Operators want status change history export.",
      status: "resolved",
      priority: "low",
      teamId: platform,
      assigneeId: alice,
      reporterId: alice,
      createdAt: now - 259_200_000,
      updatedAt: now - 86_400_000,
    });

    await ctx.db.insert("ticketTags", { ticketId: t1, tagId: ux });
    await ctx.db.insert("ticketTags", { ticketId: t2, tagId: bug });

    await ctx.db.insert("comments", {
      ticketId: t1,
      authorId: bob,
      body: "Customers on dark mode miss the status entirely.",
      createdAt: now - 2_000_000,
    });
    await ctx.db.insert("comments", {
      ticketId: t1,
      authorId: alice,
      body: "Will adjust TicketStatusBadge contrast tokens.",
      createdAt: now - 1_000_000,
    });

    await ctx.db.insert("auditEvents", {
      ticketId: t2,
      actorId: bob,
      kind: "status_change",
      fromValue: "open",
      toValue: "in_progress",
      createdAt: now - 10_000_000,
    });

    return { skipped: false, teams: 2, users: 3, tickets: 3 };
  },
});
