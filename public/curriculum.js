// Stable array positions correspond to the existing lesson and progress IDs.
export const modules = [
  {
    path: "Foundations",
    level: "Beginner",
    minutes: 12,
    objective:
      "Trace a page request from a campus laptop to its destination and identify where name resolution ends.",
    simulation: "network",
    notes: [
      "The laptop knows the portal by name. Its resolver can reuse a cached DNS answer until the record expires. On a cache miss, the recursive resolver can follow referrals and obtain the address from an authoritative server. A successful lookup supplies an address; the web connection still has to succeed.",
      "In this lab, a switch forwards a local frame and a router forwards an IP packet between networks. TCP keeps the stream of bytes in order for the application. Watch the request and response separately. A server log that records a request is evidence that it arrived, but the client may still be waiting for the response.",
    ],
    terms: [
      ["Resolver", "A DNS component that finds an answer to a naming query."],
      ["TTL", "The time a cached DNS record may be reused before refresh."],
      ["Router", "A device that forwards IP packets between networks."],
    ],
    checkpoint: {
      question:
        "The portal’s name resolves correctly, but the browser never receives a page. What has been established?",
      answers: [
        "The portal processed the page request.",
        "The client has an address to try.",
        "The database returned all requested rows.",
      ],
      correct: 1,
      explanation:
        "Name resolution supplies the destination address. The transport connection, web request, and database work each happen separately.",
    },
    explanation:
      "The workstation’s browser constructs the request. The firewall evaluates traffic in transit, and the server handles the incoming request.",
    references: [
      [
        "Cisco · How computer networks work",
        "https://www.cisco.com/site/us/en/learn/topics/networking/what-is-computer-networking.html",
      ],
      [
        "IETF · Domain names and resolvers",
        "https://www.rfc-editor.org/rfc/rfc1034",
      ],
      [
        "IETF · Transmission Control Protocol",
        "https://www.rfc-editor.org/rfc/rfc9293",
      ],
    ],
  },
  {
    path: "Foundations",
    level: "Beginner",
    minutes: 12,
    objective:
      "Predict the result of a firewall decision from direction, protocol and destination port.",
    simulation: "firewall",
    notes: [
      "Read the packet from the outside inward. A link-layer frame carries an IP packet, which carries a TCP segment in this example. The IP header identifies endpoints and the TCP header identifies ports. This division of work sits within the OSI model’s distinction between link, network, transport and application responsibilities.",
      "The firewall admits inbound traffic for the fictional web service on TCP port 443. A rule scoped to TCP does not cover UDP on the same port number. Check direction from the firewall’s perspective and apply the configured default to traffic that matches no rule. An allowed connection can still receive an application-level denial.",
    ],
    terms: [
      [
        "Encapsulation",
        "Placing data from one protocol inside another protocol’s unit of transmission.",
      ],
      [
        "Port",
        "A transport-layer number that helps identify an application endpoint.",
      ],
      ["Default policy", "The decision applied when no explicit rule matches."],
    ],
    checkpoint: {
      question:
        "The only allow rule is inbound TCP 443, with unmatched traffic denied. What happens to an inbound UDP datagram for port 443?",
      answers: [
        "It matches because the port number agrees.",
        "It is converted into TCP.",
        "It falls under the default deny policy.",
      ],
      correct: 2,
      explanation:
        "TCP and UDP have separate port spaces. The packet fails the rule’s protocol condition even though the destination number agrees.",
    },
    explanation:
      "The lab’s HTTPS service uses TCP 443, so admitting that traffic requires the corresponding inbound allow rule.",
    references: [
      [
        "IETF · Transmission Control Protocol",
        "https://www.rfc-editor.org/rfc/rfc9293",
      ],
      [
        "NIST · Firewall policy guidelines",
        "https://csrc.nist.gov/pubs/sp/800/41/r1/final",
      ],
    ],
  },
  {
    path: "Access & web",
    level: "Beginner",
    minutes: 10,
    objective:
      "Explain how a browser applies a response policy and how it differs from transport encryption.",
    simulation: "web",
    notes: [
      "Trace the response from the server to the browser. The response includes a Content-Security-Policy header. The example default source is the page’s own origin, which supplies a fallback restriction for many resource types. A specific directive can define a different policy for a particular type of resource.",
      "The HTTPS connection protects the page and its headers on the way to the browser. The browser then evaluates resource requests against the policy it received. When diagnosing a blocked asset, record its resource type, its origin, and the directive named by the browser. That evidence identifies which behavior to review.",
    ],
    terms: [
      ["Origin", "The scheme, hostname and port that identify a web origin."],
      [
        "CSP",
        "A policy that lets a site constrain browser behavior, including where resources may load from.",
      ],
      [
        "TLS",
        "A protocol for protecting a connection against disclosure and modification in transit.",
      ],
    ],
    checkpoint: {
      question:
        "A page sent over HTTPS blocks a script under its resource policy. Where is that loading decision enforced?",
      answers: [
        "In the browser interpreting the response policy.",
        "In the DNS resolver returning the page address.",
        "In the database storing user accounts.",
      ],
      correct: 0,
      explanation:
        "The browser receives the policy with the page and applies it when loading subresources.",
    },
    explanation:
      "CSP supplies rules for the browser, including permitted sources. It does not select the server’s address or change account credentials.",
    references: [
      [
        "MDN · Content Security Policy",
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy",
      ],
      [
        "MDN · Transport Layer Security",
        "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security",
      ],
    ],
  },
  {
    path: "Access & web",
    level: "Beginner",
    minutes: 11,
    objective:
      "Identify independent authentication factors and describe how a security key proves possession.",
    simulation: "auth",
    notes: [
      "A password is a knowledge factor. A registered security key can demonstrate possession using a fresh challenge. The authenticator signs the challenge with a private key and the service verifies the response with the associated public key. The challenge changes for each authentication ceremony.",
      "Compare signatures and encryption carefully. A signature lets a verifier check a message using a public key. In a public-key encryption example, a sender encrypts for a recipient using the recipient’s public key, and the recipient uses the private key to decrypt. Protecting that private key is central to both examples.",
    ],
    terms: [
      [
        "Authentication factor",
        "A type of evidence of identity, such as knowledge or possession.",
      ],
      [
        "Private key",
        "Secret key material kept under the control of its holder.",
      ],
      ["Challenge", "Fresh data supplied for an authenticator to respond to."],
    ],
    checkpoint: {
      question:
        "The school uses a security key to sign a fresh challenge. What should the service retain for verification?",
      answers: [
        "A copy of every student’s private key.",
        "The last valid signature as a reusable password.",
        "The public key associated with the registered credential.",
      ],
      correct: 2,
      explanation:
        "The verifier checks the signature with the registered public key. The authenticator keeps its private key local.",
    },
    explanation:
      "A password demonstrates knowledge and a security key demonstrates possession. A password and PIN both depend on knowledge.",
    references: [
      [
        "NIST · Authentication and authenticator management",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
      ],
      [
        "MDN · Transport Layer Security",
        "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security",
      ],
    ],
  },
  {
    path: "Access & web",
    level: "Intermediate",
    minutes: 14,
    objective:
      "Evaluate roster access separately for a student identity, class membership and requested action.",
    simulation: "auth",
    notes: [
      "The same teaching assistant can be authorized to view class A and denied class B. A server checks the authenticated identity, requested object and action together. A front-end menu may hide class B, but the server still has to enforce the class boundary when it receives a request.",
      "Linux permission bits make a useful comparison. In a mode of rw-r----- on a regular file, the owner may read and write, the owning group may read, and other users have no permission from those bits. Effective access can also depend on directory traversal, ACLs and privileges. Application roster rules need their own enforcement.",
    ],
    terms: [
      [
        "Authorization",
        "A decision about whether a subject may perform an action on a resource.",
      ],
      [
        "Least privilege",
        "Limiting a subject’s permissions to the work it needs to perform.",
      ],
      [
        "Group permission bits",
        "The read, write and execute mode bits for the owning group of a Linux file.",
      ],
    ],
    checkpoint: {
      question:
        "A roster export has mode rw-r----- with no extra ACLs. What do its group mode bits permit?",
      answers: [
        "Reading the file.",
        "Changing the file’s contents.",
        "Reading and writing the file.",
      ],
      correct: 0,
      explanation:
        "The middle three bits are r--. They grant the owning group read permission, assuming ordinary directory access and no additional controls.",
    },
    explanation:
      "The server must check the assistant’s relationship to the requested roster. A hidden control in the interface cannot enforce that relationship.",
    references: [
      [
        "OWASP · Authorization",
        "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html",
      ],
      [
        "GNU Coreutils · File permission bits",
        "https://www.gnu.org/software/coreutils/manual/html_node/Mode-Structure.html",
      ],
    ],
  },
  {
    path: "Access & web",
    level: "Beginner",
    minutes: 10,
    objective:
      "Use two independent pieces of evidence to decide how to handle an unexpected payment change.",
    simulation: "phishing",
    notes: [
      "The fictional message borrows a familiar supplier name and introduces a deadline. Compare the requested action against normal financial procedures. An unexpected payment change and a new reply address justify pausing payment, even when the message looks familiar.",
      "Retrieve contact details from a previously verified supplier directory and confirm the change through that channel. Preserve the original message and use the reporting channel available to the finance team. A report should describe the requested change, the observed mismatch and the outcome of verification.",
    ],
    terms: [
      [
        "Phishing",
        "Deceptive communication intended to induce an unsafe action or disclosure.",
      ],
      [
        "Out-of-band verification",
        "Checking a claim through a separate, independently obtained channel.",
      ],
    ],
    checkpoint: {
      question:
        "The email includes a phone number for verifying its new bank details. Which contact gives an independent check?",
      answers: [
        "The number in that email.",
        "The number already in the approved supplier record.",
        "A number supplied in a reply to the same thread.",
      ],
      correct: 1,
      explanation:
        "An independently maintained directory breaks the sender’s control over both the request and its verification.",
    },
    explanation:
      "A callback through a previously trusted contact provides separate evidence. The message’s logo and urgency come from the same unverified source.",
    references: [
      [
        "CISA · Avoid phishing scams",
        "https://www.cisa.gov/sites/default/files/2024-09/Secure-Our-World-Phishing-Tip-Sheet.pdf",
      ],
    ],
  },
  {
    path: "Foundations",
    level: "Beginner",
    minutes: 13,
    objective:
      "Connect Linux service and application events by request identifier, then state what the timeline establishes.",
    simulation: "soc",
    notes: [
      "Linux services may write structured events to the system journal, text files under /var/log, or both. An application log can show which request was denied; a service log can show whether the process was running. Where each event is stored depends on service and host configuration.",
      "The gateway received R17 and R18 during the same minute. Only R17 appears in the application’s denial record. Join the two R17 records using their shared identifier and compare timestamps with their time zones. Leave the outcome of R18 open when the available records contain no matching result.",
    ],
    terms: [
      [
        "Journal",
        "A structured event store used by systemd-based Linux systems.",
      ],
      [
        "Correlation identifier",
        "A value carried through related events so they can be assembled into one transaction.",
      ],
      [
        "Timestamp",
        "A recorded time associated with an event, interpreted with its time zone and clock source.",
      ],
    ],
    checkpoint: {
      question:
        "A gateway entry and an application entry share one minute but name different request IDs. What should the timeline show?",
      answers: [
        "A confirmed retry of the same request.",
        "One transaction with a known outcome.",
        "Two distinct IDs whose relationship requires further evidence.",
      ],
      correct: 2,
      explanation:
        "Time proximity alone cannot establish that the records describe the same request. Keep their identifiers and uncertainty visible.",
    },
    explanation:
      "The request identifier follows one transaction across services, while a time bucket or browser brand can be shared by many unrelated requests.",
    references: [
      [
        "OWASP · Application logging",
        "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html",
      ],
      [
        "TryHackMe · Cyber Security 101 outline",
        "https://tryhackme.com/path/outline/cybersecurity101",
      ],
    ],
  },
  {
    path: "Security operations",
    level: "Intermediate",
    minutes: 14,
    objective:
      "Classify a change alert by comparing its actual asset with the scope of an approved change.",
    simulation: "soc",
    notes: [
      "An alert is a prompt to investigate. Start with the observed asset identifier, event time, action and source of the evidence. The maintenance ticket provides a separate statement of what change was authorized. Compare the asset as well as the time window before closing the alert.",
      "In this case the sender identifies edge-01 and the ticket names edge-02. Record the mismatch, leave the alert open and contact the owner for clarification. A useful handoff distinguishes the confirmed event from the open question about authorization and names the next person who can resolve it.",
    ],
    terms: [
      [
        "SOC",
        "A security operations center that monitors and investigates security events.",
      ],
      [
        "Triage",
        "Initial evaluation of evidence, impact and urgency to decide what happens next.",
      ],
    ],
    checkpoint: {
      question:
        "A ticket covers edge-02 and the time window matches an alert on edge-01. What belongs in the analyst handoff?",
      answers: [
        "Both asset IDs, the time match and the unresolved authorization question.",
        "A statement that all activity in the window was approved.",
        "A conclusion that both devices were compromised.",
      ],
      correct: 0,
      explanation:
        "A precise handoff records what can be verified and what still needs investigation. Neither approval nor compromise follows from the time match.",
    },
    explanation:
      "The authorized device and observed device differ. The change window by itself does not establish approval for edge-01.",
    references: [
      [
        "NIST · Incident response recommendations",
        "https://csrc.nist.gov/pubs/sp/800/61/r3/final",
      ],
      [
        "OWASP · Application logging",
        "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html",
      ],
    ],
  },
  {
    path: "Security operations",
    level: "Intermediate",
    minutes: 14,
    objective:
      "Use a digest and evidence ledger to assess integrity and provenance of a working copy.",
    simulation: "forensics",
    notes: [
      "A cryptographic hash maps a sequence of bytes to a fixed-length digest. Compute SHA-256 over the original export and its working copy using the same procedure. A match gives strong evidence that the bytes agree. Hashing an edited copy gives a useful comparison point for detecting a change.",
      "A digest alone cannot establish who collected an export or whether its statements were true when recorded. Record the evidence identifier, source device, collection time with zone, collector, storage location and each transfer. Perform annotations on a separate copy and retain the original and its verified digest.",
    ],
    terms: [
      [
        "Digest",
        "The fixed-length output of a hash function applied to input data.",
      ],
      [
        "Chain of custody",
        "A documented history of evidence handling, storage and transfer.",
      ],
      [
        "Working copy",
        "A separate copy used for examination while the original is preserved.",
      ],
    ],
    checkpoint: {
      question:
        "The working copy matches the original digest. Which additional record establishes who took possession during a transfer?",
      answers: [
        "The hash algorithm name.",
        "A custody entry naming the giver, receiver and transfer time.",
        "A second digest of the same copy.",
      ],
      correct: 1,
      explanation:
        "A custody record documents people and handling events. Digest comparison addresses byte integrity.",
    },
    explanation:
      "Matching SHA-256 digests support byte-for-byte agreement. Ownership, authorship and factual accuracy need separate evidence.",
    references: [
      [
        "NIST · Integrating forensic techniques into incident response",
        "https://csrc.nist.gov/pubs/sp/800/86/final",
      ],
    ],
  },
  {
    path: "Security operations",
    level: "Intermediate",
    minutes: 12,
    objective:
      "Choose a containment action that isolates one affected device while preserving approved investigation access.",
    simulation: "incident",
    notes: [
      "Containment aims to limit ongoing impact while responders gather evidence. The exercise grants explicit approval to isolate client-01. Before applying the policy, identify the affected device, any required investigation channel, the person who approved the change and a way to reverse it.",
      "After the policy changes, compare separate observations. Peer communication from client-01 should stop. The approved investigation channel should remain available, and another workstation should retain normal service. These checks establish the scope of the intervention before anyone proceeds to recovery.",
    ],
    terms: [
      [
        "Containment",
        "An action that limits the spread or impact of an incident.",
      ],
      [
        "Segmentation",
        "Dividing networks into zones with controlled communication between them.",
      ],
    ],
    checkpoint: {
      question:
        "After isolating client-01, which pair of checks best tests the approved scope?",
      answers: [
        "Check only that the firewall is powered on.",
        "Count every server in the campus inventory.",
        "Verify client-01 loses peer access and an unaffected peer retains service.",
      ],
      correct: 2,
      explanation:
        "Testing both the intended restriction and an unaffected device helps the responder detect an overly broad policy.",
    },
    explanation:
      "Scoped containment limits the affected workstation’s communication while preserving service for the rest of the campus.",
    references: [
      [
        "NIST · Incident response recommendations",
        "https://csrc.nist.gov/pubs/sp/800/61/r3/final",
      ],
    ],
  },
  {
    path: "Security operations",
    level: "Intermediate",
    minutes: 13,
    objective:
      "Validate a restore against known records and identify which security goals the checks support.",
    simulation: "incident",
    notes: [
      "A backup job finished successfully, but recovery depends on being able to read and restore the result. Restore the gradebook into a separate test destination, check the expected 28 rows and reconcile sample totals against a trusted register. Record the elapsed time and the age of the restored data.",
      "The confidentiality, integrity and availability triad gives the team three distinct questions. Can only approved staff open the restored gradebook? Do the recovered values agree with the trusted source? Can the class use the service in time? Evidence for one goal cannot answer the other two.",
    ],
    terms: [
      [
        "Availability",
        "The property of being accessible and usable when needed by an authorized party.",
      ],
      ["Integrity", "Protection against unauthorized or improper alteration."],
      [
        "Confidentiality",
        "Protection against disclosure to unauthorized parties.",
      ],
    ],
    checkpoint: {
      question:
        "A test restore completes and opens promptly, but several totals differ from the trusted register. Which check failed?",
      answers: [
        "Integrity of the recovered data.",
        "Existence of the backup job.",
        "Reachability of the restored service.",
      ],
      correct: 0,
      explanation:
        "The disagreement concerns the correctness of restored values. Successful access and job completion provide different evidence.",
    },
    explanation:
      "A successful, validated restoration provides direct evidence that the saved data can be recovered and used.",
    references: [
      [
        "CISA · Ransomware response and recovery guide",
        "https://www.cisa.gov/stopransomware/ransomware-guide",
      ],
      [
        "NIST · Incident response recommendations",
        "https://csrc.nist.gov/pubs/sp/800/61/r3/final",
      ],
    ],
  },
  {
    path: "Foundations",
    level: "Intermediate",
    minutes: 12,
    objective:
      "Interpret a single HTTP result in context and separate input validation from access control.",
    simulation: "web",
    notes: [
      "A route inventory lists observed responses. Here the guest received a public homepage and a denial at the staff route. Record the identity, HTTP method, requested resource and response status with the observation. The same path can legitimately have a different outcome for a staff member or a different operation.",
      "For a grade lookup, validate the submitted class identifier against the expected format, then authorize that identity for the requested class and action. A well-formed identifier can still refer to an unauthorized class. Parameterized database operations keep supplied values separate from query structure.",
    ],
    terms: [
      [
        "HTTP 403",
        "A status code indicating that the server understood the request and refused to fulfill it.",
      ],
      [
        "Input validation",
        "Checking submitted data against expected types, formats, limits and business rules.",
      ],
      [
        "Parameter binding",
        "Supplying data values separately from a prepared query’s structure.",
      ],
    ],
    checkpoint: {
      question:
        "A submitted class ID is syntactically valid. What must the server still decide before returning records?",
      answers: [
        "Whether the browser displayed the staff link.",
        "Whether this user may read this particular class.",
        "Whether all records use the same ID format.",
      ],
      correct: 1,
      explanation:
        "Input validation establishes that the identifier has an acceptable form. Authorization determines whether the caller may access that resource.",
    },
    explanation:
      "The observed 403 establishes refusal of that request under its recorded conditions. Broader conclusions require tests of other roles and actions.",
    references: [
      [
        "OWASP · Authorization",
        "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html",
      ],
      [
        "OWASP · Input validation",
        "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html",
      ],
    ],
  },
];
