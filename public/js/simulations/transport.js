/* All addresses, requests, evidence records and events in these examples are local fixtures. */
export const part = (id, name, note) => ({ id, name, note });
export const frame = (part, title, note, record, state = "normal") => ({
  part,
  title,
  note,
  record,
  state,
});
export const select = (id, label, choices) => ({ id, label, choices });
export const question = (prompt, choices, correct, success, hint) => ({
  prompt,
  choices,
  correct,
  success,
  hint,
});

const cisco = [
  "How switches connect devices · Cisco",
  "https://www.cisco.com/site/us/en/learn/topics/small-business/network-switch-how.html",
];
const osiRef = [
  "Network layers · Cloudflare",
  "https://developers.cloudflare.com/fundamentals/reference/network-layers/",
];
const dnsRef = [
  "How DNS resolution works · Cloudflare",
  "https://www.cloudflare.com/learning/dns/what-is-dns/",
];
const firewallRef = [
  "Guidelines on firewalls and firewall policy · NIST",
  "https://csrc.nist.gov/pubs/sp/800/41/r1/final",
];

export const network = {
  title: "Follow a packet",
  objective:
    "Predict when a client needs its gateway and distinguish the jobs of a switch and a router.",
  parts: [
    part(
      "client",
      "Client",
      "This workstation has address 192.0.2.10/24. It consults its local routing table before sending a packet.",
    ),
    part(
      "switch",
      "Switch",
      "A switch chooses an outgoing link using the destination address on the local Ethernet frame.",
    ),
    part(
      "router",
      "Router",
      "A router inspects the destination IP and forwards the packet toward another network.",
    ),
    part(
      "server",
      "Server",
      "This endpoint accepts the request. The local and remote scenarios use different server addresses.",
    ),
  ],
  controls: [
    select("destination", "Server location", [
      ["remote", "Across the gateway"],
      ["local", "On the same subnet"],
    ]),
  ],
  frames({ destination }) {
    const remote = destination === "remote";
    const ip = remote ? "198.51.100.24" : "192.0.2.24";
    const stages = [
      frame(
        "client",
        "Choose the next hop",
        remote
          ? "The server is outside 192.0.2.0/24. The client addresses the frame to its gateway while keeping the server IP in the packet."
          : "Both addresses are on 192.0.2.0/24. The client can send a frame directly to the local server.",
        "Source 192.0.2.10  ·  Destination " + ip,
      ),
      frame(
        "switch",
        "Deliver the local frame",
        remote
          ? "The switch sends the frame through the gateway’s switch port."
          : "The switch sends the frame through the server’s switch port.",
        "Local next hop  ·  " + (remote ? "gateway" : "server"),
      ),
    ];
    if (remote)
      stages.push(
        frame(
          "router",
          "Cross the subnet boundary",
          "The router selects a route and prepares a new link-layer frame. The destination IP still identifies the server.",
          "Forward to 198.51.100.0/24",
        ),
      );
    stages.push(
      frame(
        "server",
        "Receive the request",
        "The destination service receives the request. A reply travels back using the server’s route to the client.",
        "Service received the sample request",
        "pass",
      ),
    );
    return stages;
  },
  checks({ destination }) {
    return destination === "remote"
      ? [
          question(
            "Which device changes the link-layer frame to forward this packet to another subnet?",
            ["Client display", "Switch", "Router"],
            2,
            "The router forwards between IP networks. The link-layer destination changes at that boundary.",
            "Find the device that has a route to the second subnet.",
          ),
        ]
      : [
          question(
            "Why did the trace skip the router?",
            [
              "The server shares the client’s subnet",
              "Every switch routes IP traffic",
              "Local frames have no destination",
            ],
            0,
            "The switch can deliver the frame directly to a device on the same subnet.",
            "Compare the first 24 bits of the two IPv4 addresses.",
          ),
        ];
  },
  reference: cisco,
};

const layers = [
  [
    "application",
    "7 · Application",
    "The application asks for a lesson. HTTP expresses what it wants from the service.",
    "HTTP request for /lesson",
  ],
  [
    "presentation",
    "6 · Presentation",
    "A text encoding turns characters into bytes. This conceptual layer helps explain how the two ends agree on a representation.",
    "UTF-8 encoded request",
  ],
  [
    "session",
    "5 · Session",
    "The model groups related exchanges into a conversation. Real Internet protocols can span multiple OSI layers.",
    "Conversation established",
  ],
  [
    "transport",
    "4 · Transport",
    "TCP adds information such as source and destination ports, sequence numbers and acknowledgments.",
    "TCP segment  [ports | application bytes]",
  ],
  [
    "network",
    "3 · Network",
    "IP adds source and destination addresses to carry the segment across networks.",
    "IP packet  [addresses | TCP segment]",
  ],
  [
    "data-link",
    "2 · Data link",
    "The local link carries a frame with link-layer addressing and an integrity check. A router builds a new frame for the next link.",
    "Ethernet frame  [link header | IP packet | check]",
  ],
  [
    "physical",
    "1 · Physical",
    "The interface encodes the frame as signals on a physical medium. The receiver recovers a stream of bits.",
    "Bits carried on the link",
  ],
];
export const osi = {
  title: "Unwrap the OSI layers",
  objective:
    "Locate ports, IP addresses and local-link addresses as a message moves through the seven-layer model.",
  parts: layers.map(([id, label, note]) => part(id, label, note)),
  controls: [
    select("direction", "Trace direction", [
      ["send", "Sender · encapsulate"],
      ["receive", "Receiver · decapsulate"],
    ]),
  ],
  frames({ direction }) {
    if (direction === "send")
      return layers.map(([id, label, note, record]) =>
        frame(id, label, note, record),
      );
    const receive = [
      "Decode signals and recover transmitted bits.",
      "Check the Ethernet frame and deliver its IP payload.",
      "Read the IP header and hand the transport payload upward.",
      "Use the transport header to identify the destination connection and reassemble its byte stream.",
      "Associate the exchange with the modeled conversation.",
      "Interpret the bytes using the agreed encoding.",
      "Deliver the decoded request to the application.",
    ];
    return [...layers]
      .reverse()
      .map(([id, label, , record], i) => frame(id, label, receive[i], record));
  },
  checks: () => [
    question(
      "A capture shows the right IP address but the wrong destination port. Which layer supplies the port?",
      ["Network", "Transport", "Data link"],
      1,
      "TCP and UDP identify endpoints with transport-layer ports.",
      "The IP layer addresses hosts. Look one layer above it.",
    ),
  ],
  reference: osiRef,
};

export const dns = {
  title: "Resolve a name",
  objective:
    "Trace a cache miss to an authoritative answer and explain how a valid cached answer changes that path.",
  parts: [
    part(
      "browser",
      "Browser",
      "Requests an address for library.campus.example so a later connection can reach the service.",
    ),
    part(
      "resolver",
      "Resolver",
      "Finds an answer for the client and caches records for their allowed lifetime.",
    ),
    part(
      "root",
      "Root",
      "Returns a referral toward the zone serving the top-level label in this fictional DNS hierarchy.",
    ),
    part(
      "tld",
      "TLD server",
      "Refers the resolver to the authoritative servers for the delegated child zone.",
    ),
    part(
      "authoritative",
      "Authoritative server",
      "Holds the zone’s records. In this model, the requested name has an A record pointing to 192.0.2.44.",
    ),
  ],
  controls: [
    select("cache", "Resolver cache", [
      ["miss", "Empty or expired"],
      ["hit", "Valid cached answer"],
    ]),
  ],
  frames({ cache }) {
    const stages = [
      frame(
        "browser",
        "Ask the resolver",
        "The browser needs an IPv4 address for a fictional library service.",
        "A library.campus.example",
      ),
    ];
    if (cache === "hit")
      stages.push(
        frame(
          "resolver",
          "Read the cache",
          "The answer has 90 seconds of validity remaining. The resolver can reuse it immediately.",
          "CACHE HIT  ·  TTL 90 s",
          "pass",
        ),
      );
    else
      stages.push(
        frame(
          "resolver",
          "Check for a usable answer",
          "The resolver has neither a useful cached answer nor a cached referral for this example.",
          "CACHE MISS",
        ),
        frame(
          "root",
          "Follow the first referral",
          "In this fictional DNS tree the root points the resolver to the server responsible for the example top-level zone.",
          "Referral  ·  example",
        ),
        frame(
          "tld",
          "Find the delegated zone",
          "The top-level server identifies the authoritative service for campus.example.",
          "Delegation  ·  campus.example",
        ),
        frame(
          "authoritative",
          "Read the A record",
          "The authoritative response includes the IPv4 address and a time to live. The resolver caches the answer.",
          "192.0.2.44  ·  TTL 300 s",
          "pass",
        ),
      );
    stages.push(
      frame(
        "browser",
        "Return the address",
        "The resolver returns the address. Establishing the web connection is a separate operation.",
        "library.campus.example  →  192.0.2.44",
        "pass",
      ),
    );
    return stages;
  },
  checks: ({ cache }) => [
    cache === "hit"
      ? question(
          "Which component answered without repeating the referral walk?",
          ["Root", "Resolver", "Authoritative server"],
          1,
          "The resolver reused a cached record while its TTL was still positive.",
          "Inspect the component that keeps previous answers.",
        )
      : question(
          "Which component supplied the A record on this cache miss?",
          ["Root", "TLD server", "Authoritative server"],
          2,
          "The authoritative server supplies the zone record. The earlier servers supplied referrals.",
          "Follow the referrals to the system responsible for campus.example.",
        ),
  ],
  reference: dnsRef,
};

export const firewall = {
  title: "Test a firewall policy",
  objective:
    "Apply a predefined inbound rule to two sample services and explain the default action.",
  parts: [
    part(
      "client",
      "Client",
      "Produces one synthetic inbound TCP connection request each time the trace runs.",
    ),
    part(
      "firewall",
      "Firewall",
      "Reads the destination port and applies the selected inbound policy. Unmatched traffic is denied.",
    ),
    part(
      "server",
      "Server",
      "Receives only traffic that passes the firewall. A reachable port still needs application-level protection.",
    ),
  ],
  controls: [
    select("policy", "Inbound policy", [
      ["https", "Allow HTTPS only"],
      ["maintenance", "Deny all during maintenance"],
    ]),
    select("traffic", "Sample request", [
      ["web", "HTTPS · TCP 443"],
      ["mail", "SMTP · TCP 25"],
    ]),
  ],
  frames({ policy, traffic }) {
    const allow = policy === "https" && traffic === "web";
    const port = traffic === "web" ? 443 : 25;
    const base = [
      frame(
        "client",
        "Send a sample request",
        "The fictional client attempts one inbound connection to the school service.",
        "Inbound TCP  ·  destination port " + port,
      ),
      frame(
        "firewall",
        "Evaluate the policy",
        policy === "https"
          ? "The only explicit allow rule matches TCP destination port 443. Every other inbound request reaches the default deny rule."
          : "The temporary maintenance policy denies all inbound connections.",
        "Policy  ·  " +
          (policy === "https"
            ? "allow tcp/443, default deny"
            : "deny all inbound"),
      ),
    ];
    base.push(
      allow
        ? frame(
            "server",
            "Request delivered",
            "Port 443 matched the explicit allow rule. The connection reaches the service.",
            "ALLOW  ·  one request delivered",
            "pass",
          )
        : frame(
            "firewall",
            "Request stopped",
            policy === "maintenance"
              ? "Maintenance mode denied the connection before it reached the server."
              : "TCP port 25 has no matching allow rule. The firewall used its default deny action.",
            "DENY  ·  zero requests delivered",
            "block",
          ),
    );
    return base;
  },
  checks: ({ policy, traffic }) => {
    const allowed = policy === "https" && traffic === "web";
    return [
      question(
        "What is the firewall’s decision for the selected request?",
        ["Deliver the request", "Drop the request"],
        allowed ? 0 : 1,
        allowed
          ? "The request matched the HTTPS allow rule."
          : "The selected inbound policy denies this traffic.",
        "Compare the request’s port with the complete policy, including the default action.",
      ),
    ];
  },
  reference: firewallRef,
};
