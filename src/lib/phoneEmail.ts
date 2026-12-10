/** Phone accounts are stored as a hidden email (no SMS cost). Shared by app and server. */
export const PHONE_DOMAIN = "phone.khariati-bloodbank.app";
export const phoneToEmail = (phone: string) => `p${phone}@${PHONE_DOMAIN}`;
export const emailToPhone = (email?: string | null) =>
  email && email.endsWith("@" + PHONE_DOMAIN) ? email.slice(1, email.indexOf("@")) : null;
