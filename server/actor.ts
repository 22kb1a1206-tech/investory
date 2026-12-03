export type Actor = {
  userId: string;
  email: string;
  name?: string;
  organizationId: string;
  role: string;
  platformRole?: string | null;
  ip?: string;
};
