import { part, frame, select, question } from "./transport.js";
const ref = [
  "NIST incident response recommendations",
  "https://csrc.nist.gov/pubs/sp/800/61/r3/final",
];
export const soc = {
  title: "Investigate a change alert",
  objective:
    "Compare the observed asset, time and change owner with the approved ticket.",
  parts: [
    part("sensor", "Sensor", "Edge device records a policy change."),
    part("events", "Event store", "Preserves the timestamp and source asset."),
    part("analyst", "Analyst", "Checks the maintenance window and ticket."),
    part("alert", "Alert", "The analyst records a disposition with evidence."),
  ],
  controls: [
    select("ticket", "Approved change", [
      ["other", "Edge-02 only"],
      ["same", "Edge-01 at 11:40"],
    ]),
  ],
  frames: ({ ticket }) => [
    frame(
      "sensor",
      "Collect the event",
      "The firewall reports a rule update.",
      "11:40 · policy changed · edge-01",
    ),
    frame(
      "events",
      "Normalize the record",
      "The event retains its source identity and time.",
      "sensor fw-1 · host edge-01",
    ),
    frame(
      "analyst",
      "Read the change ticket",
      "Compare the authorized system with the observed system.",
      "CHG-42 · " +
        (ticket === "same" ? "edge-01" : "edge-02") +
        " · 11:30–12:00",
    ),
    frame(
      "alert",
      "Classify the evidence",
      "Use the checkpoint to choose a disposition.",
      "Review pending",
    ),
  ],
  checks: ({ ticket }) => [
    question(
      "How should the analyst classify this change?",
      ["Consistent with the ticket", "Escalate for owner verification"],
      ticket === "same" ? 0 : 1,
      "The asset and maintenance window must both agree.",
      "Check the host name in the event against the ticket.",
    ),
  ],
  reference: ref,
};
export const forensics = {
  title: "Verify an evidence copy",
  objective:
    "Distinguish file integrity from the custody history of an evidence item.",
  parts: [
    part(
      "source",
      "Original drive",
      "Retain the sealed original and record its identifier.",
    ),
    part("copy", "Working copy", "Analyze a verified duplicate."),
    part(
      "hash",
      "Hash comparison",
      "Identical digests support a byte-for-byte match.",
    ),
    part(
      "ledger",
      "Custody ledger",
      "Record handler, time, item and transfer reason.",
    ),
  ],
  controls: [
    select("copy", "Working copy", [
      ["intact", "Original export"],
      ["changed", "Edited export"],
    ]),
  ],
  frames: ({ copy }) => [
    frame(
      "source",
      "Identify the evidence",
      "Timestamp the acquisition using an explicit timezone.",
      "E-17 · 09:40 UTC · analyst Lin",
    ),
    frame(
      "copy",
      "Prepare a working copy",
      "The original remains read-only.",
      "W-17 · " + copy,
    ),
    frame(
      "hash",
      "Compare digest prefixes",
      "The exercise displays abbreviated sample hashes.",
      "E-17 93af21 · W-17 " + (copy === "intact" ? "93af21" : "b4f002"),
    ),
    frame(
      "ledger",
      "Record the decision",
      "Store the comparison result with the custody entry.",
      copy === "intact"
        ? "Verified duplicate · transfer logged"
        : "Mismatch · quarantine copy and reacquire",
    ),
  ],
  checks: ({ copy }) => [
    question(
      "What should happen to this copy?",
      ["Use the verified working copy", "Investigate the mismatch"],
      copy === "intact" ? 0 : 1,
      "A mismatch requires a fresh verified copy before analysis.",
      "Compare the two displayed fingerprints.",
    ),
  ],
  reference: ref,
};
export const incident = {
  title: "Recover a campus endpoint",
  objective: "Sequence detection, scoped containment and verified restoration.",
  parts: [
    part(
      "detect",
      "Detection",
      "Identify the affected workstation and preserve evidence.",
    ),
    part(
      "contain",
      "Containment",
      "Apply a scoped policy to limit peer traffic.",
    ),
    part(
      "recover",
      "Recovery",
      "Restore from an inspected backup in an isolated network.",
    ),
    part(
      "restore",
      "Restoration",
      "Verify the data and monitor the endpoint before reconnecting.",
    ),
  ],
  controls: [
    select("backup", "Restore test", [
      ["pass", "Checksum and record count match"],
      ["fail", "Record count differs"],
    ]),
  ],
  frames: ({ backup }) => [
    frame(
      "detect",
      "Detect unusual traffic",
      "The sensor records an unexpected outbound pattern.",
      "Client-01 · case IR-9",
    ),
    frame(
      "contain",
      "Restrict lateral traffic",
      "Keep the investigation channel open.",
      "Policy · peers denied · analyst allowed",
    ),
    frame(
      "recover",
      "Restore to staging",
      "Compare recovered rows with the known-good register.",
      "Expected 28 · recovered " + (backup === "pass" ? 28 : 24),
    ),
    frame(
      "restore",
      "Decide on reconnection",
      "Only verified data is eligible for release.",
      backup === "pass"
        ? "Validation passed · monitor client"
        : "Validation failed · retain isolation",
    ),
  ],
  checks: ({ backup }) => [
    question(
      "Which next step fits the restore evidence?",
      ["Reconnect with monitoring", "Keep isolated and investigate"],
      backup === "pass" ? 0 : 1,
      "Recovery depends on verified service and data integrity.",
      "Compare expected and recovered counts.",
    ),
  ],
  reference: ref,
};
