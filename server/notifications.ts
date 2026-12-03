import { Membership, Notification, NotificationPreference, User } from "@/server/models";
import { sendEmail } from "@/server/email";

type EmailFlag =
  | "emailLowStock"
  | "emailOutOfStock"
  | "emailExpiring"
  | "emailExpired"
  | "emailPurchase"
  | "emailStockReceived";

export async function notifyOrg(input: {
  organizationId: string;
  type: string;
  title: string;
  body: string;
  href?: string;
  dedupeKey?: string;
  emailFlag?: EmailFlag;
}) {
  const members = await Membership.find({ organizationId: input.organizationId, status: "active" });
  for (const member of members) {
    const prefs = await NotificationPreference.findOne({
      organizationId: input.organizationId,
      userId: member.userId,
    });
    if (prefs?.inApp !== false) {
      try {
        await Notification.create({
          organizationId: input.organizationId,
          userId: member.userId,
          type: input.type,
          title: input.title,
          body: input.body,
          href: input.href ?? "",
          dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${member.userId}` : undefined,
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
      }
    }
    if (!input.emailFlag || prefs?.[input.emailFlag] === false) continue;
    const user = await User.findById(member.userId);
    if (!user?.email) continue;
    await sendEmail({
      to: user.email,
      subject: `SmartStock: ${input.title}`,
      text: input.body,
    }).catch((error) => {
      console.error("[notify-email]", error instanceof Error ? error.message : error);
    });
  }
}

export async function unreadCount(organizationId: string, userId: string) {
  return Notification.countDocuments({ organizationId, userId, readAt: null });
}
