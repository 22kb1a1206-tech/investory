type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendEmail(message: EmailMessage) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "SmartStock <onboarding@resend.dev>";
  if (!key) {
    console.info("[email:dev]", { to: message.to, subject: message.subject, text: message.text });
    return { delivered: false, mode: "log" as const };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html ?? `<p>${message.text}</p>`,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Email provider failed: ${response.status} ${body.slice(0, 200)}`);
  }
  return { delivered: true, mode: "resend" as const };
}

export function appUrl(path: string) {
  const base = process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return new URL(path, base).toString();
}
