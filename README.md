# CipherSchool

A cybersecurity school built with HTML, CSS, browser JavaScript, and a Node.js backend. Use Node.js 22.13 or later.

## Run locally

```sh
npm start
```

Open http://localhost:3000. The project uses Node’s built-in HTTP and SQLite modules. No packages need to be installed. Set PORT to use another port. Account records, sessions, service requests and lesson progress persist in .data/campus.sqlite. Set CIPHER_DATA_DIR to change the database directory.

## Explore the project

- Home introduces the school through an animated isometric campus and an interactive lab preview.
- School contains a selectable network diagram, a four-step timeline, a practice terminal, references, and quizzes. Guests save progress on the current browser. Account holders save new completions on the server.
- Services requires an account for the assessment form and console. The console supports help, status, clear, a simulated npm install, and check dns. The DNS command reads public SPF and DMARC records at the registered hostname through Google Public DNS. Assessment requests are stored for manual review.
- About includes the sample team profile and creator’s journal. Edit their copy in public/app.js. Lesson content and source links are in public/lab.js.

The Node server runs locally. npm run build produces the corresponding hosted Worker using the same API and a D1 database binding. Schema migrations are in drizzle/.

