import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { isAllowedStatusTransition } from "../shared/status";

const statusValidator = v.union(
  v.literal("open"),
  v.literal("in_progress"),
  v.literal("resolved"),
  v.literal("closed"),
);

const priorityValidator = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("urgent"),
);

export const list = query({
  args: {
    teamId: v.optional(v.id("teams")),
    status: v.optional(statusValidator),
  },
  handler: async (ctx, args) => {
    let tickets;
    if (args.teamId) {
      tickets = await ctx.db
        .query("tickets")
        .withIndex("by_team", (q) => q.eq("teamId", args.teamId!))
        .collect();
    } else {
      tickets = await ctx.db.query("tickets").collect();
    }
    if (args.status) {
      tickets = tickets.filter((t) => t.status === args.status);
    }
    return tickets.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const getById = query({
  args: { ticketId: v.id("tickets") },
  handler: async (ctx, args) => {
    const ticket = await ctx.db.get(args.ticketId);
    if (!ticket) return null;
    const assignee = ticket.assigneeId
      ? await ctx.db.get(ticket.assigneeId)
      : null;
    const reporter = await ctx.db.get(ticket.reporterId);
    const team = await ctx.db.get(ticket.teamId);
    const tagLinks = await ctx.db
      .query("ticketTags")
      .withIndex("by_ticket", (q) => q.eq("ticketId", args.ticketId))
      .collect();
    const tags = (
      await Promise.all(tagLinks.map((l) => ctx.db.get(l.tagId)))
    ).filter(Boolean);
    return { ticket, assignee, reporter, team, tags };
  },
});

export const updateStatus = mutation({
  args: {
    ticketId: v.id("tickets"),
    status: statusValidator,
    actorId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const ticket = await ctx.db.get(args.ticketId);
    if (!ticket) throw new Error("Ticket not found");
    if (!isAllowedStatusTransition(ticket.status, args.status)) {
      throw new Error(
        `Illegal status transition: ${ticket.status} → ${args.status}`,
      );
    }
    const from = ticket.status;
    await ctx.db.patch(args.ticketId, {
      status: args.status,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("auditEvents", {
      ticketId: args.ticketId,
      actorId: args.actorId,
      kind: "status_change",
      fromValue: from,
      toValue: args.status,
      createdAt: Date.now(),
    });
    return args.ticketId;
  },
});

export const assign = mutation({
  args: {
    ticketId: v.id("tickets"),
    assigneeId: v.id("users"),
    actorId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const ticket = await ctx.db.get(args.ticketId);
    if (!ticket) throw new Error("Ticket not found");
    const from = ticket.assigneeId ?? "";
    await ctx.db.patch(args.ticketId, {
      assigneeId: args.assigneeId,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("auditEvents", {
      ticketId: args.ticketId,
      actorId: args.actorId,
      kind: "assignment",
      fromValue: String(from),
      toValue: String(args.assigneeId),
      createdAt: Date.now(),
    });
    return args.ticketId;
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    teamId: v.id("teams"),
    reporterId: v.id("users"),
    priority: priorityValidator,
    assigneeId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ticketId = await ctx.db.insert("tickets", {
      title: args.title,
      description: args.description,
      status: "open",
      priority: args.priority,
      teamId: args.teamId,
      assigneeId: args.assigneeId,
      reporterId: args.reporterId,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("auditEvents", {
      ticketId,
      actorId: args.reporterId,
      kind: "created",
      toValue: "open",
      createdAt: now,
    });
    return ticketId;
  },
});
