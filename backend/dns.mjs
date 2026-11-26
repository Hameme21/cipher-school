export async function checkDomain(domain) {
  async function records(host, prefix) {
    const res = await fetch(
      "https://dns.google/resolve?type=TXT&name=" + encodeURIComponent(host),
      { signal: AbortSignal.timeout(7000) },
    );
    if (!res.ok) throw Error();
    const data = await res.json();
    if (![0, 3].includes(data.Status)) throw Error();
    return (
      (data.Answer || [])
        .filter((r) => r.type === 16)
        .map((r) => r.data.replaceAll('"', ""))
        .find((r) => r.toLowerCase().startsWith(prefix)) ||
      "No matching record at this hostname."
    );
  }
  const [spf, dmarc] = await Promise.all([
    records(domain, "v=spf1"),
    records("_dmarc." + domain, "v=dmarc1"),
  ]);
  return (
    domain +
    " · public DNS\nSPF: " +
    spf +
    "\nDMARC: " +
    dmarc +
    "\nRecords apply to this hostname. Parent-domain policies may also apply."
  );
}
