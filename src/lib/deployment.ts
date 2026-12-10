export function isDemoOnly(): boolean {
  return process.env.CONVOY_DEMO_ONLY === "1";
}
