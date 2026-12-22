import { part, frame, select, question } from "./transport.js";

function modularPower(value, exponent, modulus) {
  let result = 1;
  for (let n = 0; n < exponent; n++) result = (result * value) % modulus;
  return result;
}

export const cryptoLab = {
  title: "Open a sealed message",
  objective:
    "Use a recipient’s public key to encrypt a symbol and identify the key that recovers it.",
  parts: [
    part(
      "plaintext",
      "Plaintext",
      "One chosen letter is encoded as an integer for a small, arithmetic-only RSA demonstration.",
    ),
    part(
      "public-key",
      "Public key",
      "The recipient shares (n = 3233, e = 17). The sender uses the pair to encrypt the message.",
    ),
    part(
      "ciphertext",
      "Ciphertext",
      "The encrypted integer can pass along the modeled channel. In practice, RSA encryption needs secure padding and much larger keys.",
    ),
    part(
      "private-key",
      "Private key",
      "The private exponent d = 2753 is shown here so the teaching example can be checked by hand. A real private key stays secret.",
    ),
  ],
  controls: [
    select("letter", "Message symbol", [
      ["A", "A · 65"],
      ["B", "B · 66"],
      ["C", "C · 67"],
    ]),
    select("recipient", "Key used to open", [
      ["matching", "Recipient’s private key"],
      ["other", "A different private key"],
    ]),
  ],
  frames({ letter, recipient }) {
    const value = letter.charCodeAt(0),
      ciphertext = modularPower(value, 17, 3233);
    const matches = recipient === "matching";
    const recovered = matches
      ? modularPower(ciphertext, 2753, 3233)
      : modularPower(ciphertext, 157, 2773);
    return [
      frame(
        "plaintext",
        "Encode one character",
        "The sender converts the selected character to its numeric value.",
        "Message " + letter + "  ·  integer " + value,
      ),
      frame(
        "public-key",
        "Use the public key",
        "Raise the message to the public exponent and reduce it modulo the recipient’s modulus. This toy calculation is deterministic.",
        value + "^17 mod 3233 = " + ciphertext,
      ),
      frame(
        "ciphertext",
        "Carry the encrypted integer",
        "Anyone can see the transmitted number. The demonstration uses tiny keys to make the transformation visible.",
        "Channel carries " + ciphertext,
      ),
      frame(
        "private-key",
        matches ? "Recover the original symbol" : "Try the other key",
        matches
          ? "The matching private exponent reverses the toy transformation and restores the original character."
          : "This private key belongs to a different key pair. Its calculation does not recover the selected message.",
        matches
          ? ciphertext + "^2753 mod 3233 = " + recovered + "  ·  " + letter
          : ciphertext +
              "^157 mod 2773 = " +
              recovered +
              "  ·  original " +
              value,
        matches ? "pass" : "block",
      ),
    ];
  },
  checks: () => [
    question(
      "Which key can the sender obtain openly to send a confidential message to this recipient?",
      [
        "The recipient’s private key",
        "The recipient’s public key",
        "The sender’s private key",
      ],
      1,
      "The public key encrypts for its owner. The corresponding private key is needed to decrypt.",
      "Look at which key the recipient shares before the message is sent.",
    ),
  ],
  reference: [
    "Public-key encryption with RSA-OAEP · MDN",
    "https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt",
  ],
};

export const auth = {
  title: "Verify a sign-in",
  objective:
    "Separate the proof of an identity from the permission to access a resource.",
  parts: [
    part(
      "user",
      "Student",
      "Mira has a student account, a valid password and a registered security key.",
    ),
    part(
      "application",
      "Application",
      "The lesson service enforces resource permissions after authentication succeeds.",
    ),
    part(
      "identity",
      "Identity service",
      "Checks the first credential and requires the registered second factor before creating this session.",
    ),
    part(
      "mfa",
      "Security key",
      "Offers a separate possession factor. The example represents a successful or missing key response.",
    ),
  ],
  controls: [
    select("proof", "Evidence presented", [
      ["password", "Password only"],
      ["key", "Password and security key"],
    ]),
    select("resource", "Requested resource", [
      ["lesson", "Own lesson notes"],
      ["admin", "Instructor settings"],
    ]),
  ],
  frames({ proof, resource }) {
    const stages = [
      frame(
        "user",
        "Request a session",
        "Mira opens a resource in the school application. This fictional account has the student role.",
        "User mira  ·  role student",
      ),
      frame(
        "identity",
        "Verify the password",
        "The password matches the account. The identity provider still requires a possession factor.",
        "Password verified  ·  MFA required",
      ),
    ];
    if (proof === "password")
      stages.push(
        frame(
          "mfa",
          "Wait for the security key",
          "The second factor is missing. The application receives no authenticated student session.",
          "Sign-in incomplete  ·  access withheld",
          "block",
        ),
      );
    else {
      stages.push(
        frame(
          "mfa",
          "Accept a possession proof",
          "The key answers the fictional challenge. Both required factors are now verified.",
          "Identity verified  ·  student session issued",
          "pass",
        ),
      );
      stages.push(
        resource === "lesson"
          ? frame(
              "application",
              "Allow the student resource",
              "The notes belong to Mira. The application grants the operation defined for her role and this record.",
              "Read own notes  ·  allowed",
              "pass",
            )
          : frame(
              "application",
              "Enforce the resource permission",
              "The verified account is a student. Only instructors have permission to change these settings.",
              "Instructor settings  ·  forbidden",
              "block",
            ),
      );
    }
    return stages;
  },
  checks: ({ proof, resource }) => [
    proof === "password"
      ? question(
          "What is missing from this attempt?",
          [
            "An instructor role",
            "Possession of the registered key",
            "A second password",
          ],
          1,
          "This policy requires a possession factor in addition to the password.",
          "Which proof comes from something Mira holds?",
        )
      : question(
          "Who decides whether the verified student can open " +
            (resource === "lesson" ? "her notes?" : "the instructor settings?"),
          [
            "The application’s access policy",
            "The keyboard",
            "The password field",
          ],
          0,
          "Authentication establishes identity. The resource owner and role determine authorization.",
          "Look at the check that happens after sign-in succeeds.",
        ),
  ],
  reference: [
    "Multifactor authentication · CISA",
    "https://www.cisa.gov/sites/default/files/2024-09/Secure-Our-World-MFA-Tip-Sheet.pdf",
  ],
};

export const phishing = {
  title: "Inspect a suspicious email",
  objective:
    "Inspect the sender, destination and attachment in a fictional message, then report the evidence.",
  parts: [
    part(
      "sender",
      "Sender",
      "The display name says Campus Support, but the sending domain is outside the school’s known campus.example domain.",
    ),
    part(
      "link",
      "Link preview",
      "The button caption says Student Portal. Its displayed destination belongs to account-review.example. This address is inert.",
    ),
    part(
      "attachment",
      "Attachment",
      "The message includes an unexpected archive. Inspecting its name here does not open or download a file.",
    ),
    part(
      "report",
      "Report",
      "The school’s reporting channel accepts a copy of the original message with its headers for analysis.",
    ),
  ],
  controls: [],
  exhibit: {
    title: "Training inbox",
    lines: [
      "From   Campus Support <desk@account-review.example>",
      "Subject   Verify your library access today",
      "Your access expires in one hour. Open Student Portal to keep your notes.",
      "Link preview   https://account-review.example/renew",
      "Attachment   Access-review.zip",
    ],
  },
  frames: () => [
    frame(
      "sender",
      "Check who sent it",
      "Compare the actual sender domain with the known domain for the school. A familiar display name alone does not establish identity.",
      "Expected campus.example  ·  received account-review.example",
    ),
    frame(
      "link",
      "Inspect the destination",
      "The message urges immediate action. Read the destination printed in the preview and compare it with the school’s known portal.",
      "Visible label Student Portal  ·  destination account-review.example",
    ),
    frame(
      "attachment",
      "Review the unexpected file",
      "The student did not request a file. An unexpected archive is another reason to verify the message through a previously known contact method.",
      "Access-review.zip  ·  unsolicited",
    ),
    frame(
      "report",
      "Send to the reporting channel",
      "Report the suspicious message through the school’s established process. Preserve its original sender and delivery information.",
      "Training message ready to report",
    ),
  ],
  checks: () => [
    {
      type: "multi",
      prompt: "Mark the three items to include in your report.",
      choices: [
        "Unexpected sending domain",
        "A greeting in English",
        "Unfamiliar link destination",
        "Unrequested archive",
      ],
      correct: [0, 2, 3],
      submit: "Report sample",
      success:
        "Sample reported. The sender mismatch, destination and attachment give the reviewer concrete evidence to investigate.",
      hint: "Compare the actual addresses with the school domain and identify the unexpected file. The language of a greeting is insufficient evidence.",
    },
  ],
  reference: [
    "Recognize and report phishing · CISA",
    "https://www.cisa.gov/sites/default/files/2024-09/Secure-Our-World-Phishing-Tip-Sheet.pdf",
  ],
};

export const web = {
  title: "Trace a protected record",
  objective:
    "Determine where a request stops when its input, identity or record permission is invalid.",
  parts: [
    part(
      "browser",
      "Browser",
      "Sends one of four predefined requests for a school note. Browser-provided identifiers are untrusted.",
    ),
    part(
      "application",
      "Application",
      "Checks the session, validates the note identifier and verifies that the requested note belongs to the student.",
    ),
    part(
      "database",
      "Database",
      "Receives a parameterized lookup scoped to the authorized account. The application returns only the fields needed by the page.",
    ),
  ],
  controls: [
    select("request", "Sample request", [
      ["own", "Signed in · own note"],
      ["other", "Signed in · another student’s note"],
      ["invalid", "Signed in · invalid identifier"],
      ["guest", "Guest · protected note"],
    ]),
  ],
  frames({ request }) {
    const id =
      request === "invalid"
        ? "not-a-number"
        : request === "other"
          ? "84"
          : "17";
    const stages = [
      frame(
        "browser",
        "Ask for a note",
        "The browser supplies a note identifier. Access checks run on the server for every request.",
        "GET /notes/" + id,
      ),
    ];
    if (request === "guest")
      return [
        ...stages,
        frame(
          "application",
          "Require a session",
          "No authenticated student session accompanies this request. The application requires sign-in.",
          "401  ·  sign-in required",
          "block",
        ),
      ];
    stages.push(
      frame(
        "application",
        "Identify the requester",
        "The sample session identifies Mira. The requested record still needs a separate permission check.",
        "Session verified  ·  student mira",
      ),
    );
    if (request === "invalid")
      return [
        ...stages,
        frame(
          "application",
          "Validate the identifier",
          "This endpoint accepts positive integer identifiers. The supplied value fails the validation rule.",
          "400  ·  invalid note ID",
          "block",
        ),
      ];
    stages.push(
      frame(
        "database",
        "Scope the lookup",
        "The application binds the note ID and the session owner as query parameters. The owner condition limits the records it can retrieve.",
        "note_id = " + id + "  ·  owner = mira",
      ),
    );
    stages.push(
      request === "other"
        ? frame(
            "application",
            "Withhold an inaccessible record",
            "No authorized row matches this request. The response does not reveal whether another student owns that identifier.",
            "404  ·  note unavailable",
            "block",
          )
        : frame(
            "browser",
            "Display the authorized note",
            "The response includes the title and note text. The browser renders the text as data.",
            "200  ·  note 17  ·  owner mira",
            "pass",
          ),
    );
    return stages;
  },
  checks: () => [
    question(
      "A signed-in student changes a valid note ID. Which control keeps someone else’s note private?",
      [
        "Integer validation alone",
        "A record-level permission check",
        "Hiding the address bar",
      ],
      1,
      "An ownership check ties the requested record to the authenticated student on every request.",
      "A well-formed ID can still refer to another person’s record.",
    ),
  ],
  reference: [
    "Authorization guidance · OWASP",
    "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html",
  ],
};
