/**
 * Explicit ESM exports for registerHooks fixtures. A dynamic CommonJS
 * module.exports assignment cannot advertise named exports to Node's linker.
 * Retain the actual fixture values (functions, objects, identity), not copies.
 */
export function fixtureModuleSource(
  symbol: string,
  stubs: Record<string, object>,
  name: string,
) {
  const fixture = stubs[name];
  if (!fixture) throw new Error("Unknown test fixture: " + name);
  const lines = [
    `const fixture = globalThis[Symbol.for(${JSON.stringify(symbol)})][${JSON.stringify(name)}];`,
  ];
  for (const [index, key] of Object.keys(fixture).entries()) {
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) throw new Error("Invalid fixture export: " + key);
    lines.push(`const binding${index} = fixture[${JSON.stringify(key)}]; export { binding${index} as ${key} };`);
  }
  return lines.join("\n");
}
