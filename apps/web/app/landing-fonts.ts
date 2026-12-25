import localFont from "next/font/local";

export { circular } from "./session-action-font";

export const redaction = localFont({
  src: "./fonts/redaction-35-latin-400-normal.woff2",
  variable: "--font-redaction-family",
  weight: "400",
  style: "normal",
  display: "swap",
});
