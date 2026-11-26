# CipherSchool

A cybersecurity school built with HTML, CSS, browser JavaScript, and a Node.js backend. Use Node.js 22.13 or later.

## Run locally

```sh
npm start
```

Open http://localhost:3000. The project uses Node’s built-in HTTP and SQLite modules. No packages need to be installed. Set PORT to use another port. Account records, sessions, service requests and lesson progress persist in .data/campus.sqlite. Set CIPHER_DATA_DIR to change the database directory.

## Project files

Edit public/index.html for page content, forms, and lab templates. Edit public/style.css for appearance and public/script.js for navigation, login and service interactions. The canvas and lesson logic are in public/network.js and public/lab.js. The Node server and API are in backend/.

## Explore the project

- Home introduces the school through an animated isometric campus and an interactive lab preview.
- School offers a demo login using demo@cipherschool.test and CipherDemo2026!. Demo lesson completions are shared. School contains a selectable network diagram, a 12-lesson timeline, a practice terminal, references, and quizzes. Guests save progress on the current browser. Account holders save new completions on the server.
- Services accepts public assessment forms and terminal commands. The console supports help, status, clear, a simulated npm install, nmap demo, gobuster demo, and check dns. The DNS command reads public SPF and DMARC records at the registered hostname through Google Public DNS. Assessment requests are stored for manual review.
- About includes the sample team profile and creator’s journal. Edit their copy in public/index.html. Lesson content and references are in public/lab.js and public/cases.js.

The Node server runs locally. npm run build produces the corresponding hosted Worker using the same API and a D1 database binding. Schema migrations are in drizzle/.


## Deploying the terminal

On the hosted Sites Worker, the live DNS command calls Google Public DNS over HTTPS. The two inventory commands display fixed sample reports. Type `status` to see the active DNS transport.

On a Node deployment, run the app behind your HTTPS reverse proxy. To route DNS diagnostics through SSH, provision a dedicated Linux account on your own SSH host. Put backend/ssh-command.mjs and backend/dns.mjs in /opt/cipherschool on that host. Install Node.js there. Bind the diagnostics public key to a forced command in that account’s authorized_keys, using the actual absolute path to Node on that machine:

```text
restrict,command="/usr/bin/node /opt/cipherschool/ssh-command.mjs" ssh-ed25519 YOUR_DIAGNOSTICS_PUBLIC_KEY
```

On the Node app host, install the OpenSSH client. Configure a host alias with HostName, User, IdentityFile, IdentitiesOnly yes, and a known_hosts entry verified against the remote host fingerprint. Set CIPHER_SSH_HOST to that alias before starting Node. If using a dedicated SSH config file, set CIPHER_SSH_CONFIG to its absolute path. Store the private key outside the repository.

The browser submits a DNS lookup over HTTPS. The Node server sends only a validated domain on SSH stdin to the fixed handler. Test with `status` and `check dns example.com`. A failed SSH connection returns an error. The Sites Worker build uses HTTPS directly, so deploying it requires no SSH credentials.
