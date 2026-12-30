import "server-only";

const read = (k: string) => process.env[k]?.trim() ?? "";
/** Who runs this service. The legal pages, and every link to them, stay hidden until all four required values are set. */
export const company = {
  name: read("COMPANY_NAME"), address: read("COMPANY_ADDRESS"), email: read("COMPANY_EMAIL"), phone: read("COMPANY_PHONE"),
  /** Optional business licence number (NIB). */
  nib: read("COMPANY_NIB"),
};
export const missingCompany = () => (["name", "address", "email", "phone"] as const).filter((k) => !company[k]).map((k) => `COMPANY_${k.toUpperCase()}`);
export const legalReady = missingCompany().length === 0;
