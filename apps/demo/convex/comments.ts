import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByTicket = query({
  args: { ticketId: v.id("tickets") },
  handler: async (ctx, args) => {
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_ticket", (q) => q.eq("ticketId", args.ticketId))
      .collect();
    const withAuthors = await Promise.all(
      comments.map(async (c) => {
        const author = await ctx.db.get(c.authorId);
        return { comment: c, author };
      }),
    );
    return withAuthors.sort(
      (a, b) => a.comment.createdAt - b.comment.createdAt,
    );
  },
});

export const add = mutation({
  args: {
    ticketId: v.id("tickets"),
    authorId: v.id("users"),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const ticket = await ctx.db.get(args.ticketId);
    if (!ticket) throw new Error("Ticket not found");
    return await ctx.db.insert("comments", {
      ticketId: args.ticketId,
      authorId: args.authorId,
      body: args.body,
      createdAt: Date.now(),
    });
  },
});
