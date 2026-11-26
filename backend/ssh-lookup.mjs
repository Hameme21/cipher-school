import { execFile } from "node:child_process";

// The host is an operator-configured OpenSSH alias. Only the hostname to
// look up goes over stdin. The remote command is constant.
export function createSshLookup(
  alias,
  configFile = process.env.CIPHER_SSH_CONFIG,
) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$/.test(alias))
    throw new Error("CIPHER_SSH_HOST must be an OpenSSH host alias.");
  return (domain) =>
    new Promise((resolve, reject) => {
      const child = execFile(
        "ssh",
        [
          ...(configFile ? ["-F", configFile] : []),
          "-T",
          "-o",
          "BatchMode=yes",
          "-o",
          "StrictHostKeyChecking=yes",
          "-o",
          "ClearAllForwardings=yes",
          "-o",
          "ForwardAgent=no",
          "-o",
          "ConnectTimeout=5",
          alias,
          "cipherschool-dns",
        ],
        { timeout: 15000, maxBuffer: 32768, windowsHide: true },
        (error, stdout) => {
          if (error) return reject(new Error("SSH lookup failed."));
          try {
            const report = JSON.parse(stdout);
            if (report.domain !== domain || typeof report.output !== "string")
              throw new Error("Unexpected SSH response.");
            resolve(report.output);
          } catch (error) {
            reject(error);
          }
        },
      );
      child.stdin.on("error", reject);
      child.stdin.end(JSON.stringify({ domain }) + "\n");
    });
}
