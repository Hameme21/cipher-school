#!/usr/bin/env node
import { checkDomain } from "./dns.mjs";

// Run as the forced command for the dedicated diagnostics key.
try {
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 1024) throw new Error();
  }
  const { domain } = JSON.parse(input);
  if (
    typeof domain !== "string" ||
    domain.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain)
  )
    throw new Error();
  console.log(JSON.stringify({ domain, output: await checkDomain(domain) }));
} catch {
  process.stderr.write("Unable to complete DNS lookup.\n");
  process.exitCode = 1;
}
