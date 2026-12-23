# CipherSchool

A cybersecurity school built with HTML, CSS, browser JavaScript, and a Node.js backend. Use Node.js 22.13 or later.

## Run locally

```sh
npm ci
npm start
```

Open http://localhost:3000. The project uses Node’s built-in HTTP and SQLite modules. The start script bundles the Three.js viewer using esbuild. Install development dependencies when building the viewer. Set PORT to use another port. Account records, sessions, service requests, quiz attempts and lesson progress persist in .data/campus.sqlite. Set CIPHER_DATA_DIR to change the database directory.

## Project files

Edit public/index.html for page content, forms, and lab templates. Edit public/style.css for the existing layout and public/academy.css for the theme, dashboard and 3D exhibits and public/script.js for navigation, login and service interactions. The canvas and lesson logic are in public/network.js and public/lab.js. The Node server and API are in backend/.

## Explore the project

- Home introduces the school through an animated isometric campus and an interactive lab preview.
- School offers a demo login using demo@cipherschool.test and CipherDemo2026!. Demo lesson completions are shared. School contains a selectable network diagram, a 12-lesson timeline, a practice terminal, references, and quizzes. Guests save progress on the current browser. Account holders save new completions on the server.
- Services accepts public assessment forms and terminal commands. The console supports help, status, clear, a simulated npm install, nmap demo, gobuster demo, and check dns. The DNS command reads public SPF and DMARC records at the registered hostname through Google Public DNS. Assessment requests are stored for manual review.
- About includes the sample team profile and creator’s journal. Edit their copy in public/index.html. Lesson content and references are in public/lab.js and public/cases.js.

Use the School dashboard to filter modules by path, continue the next incomplete lesson, and review best scores and recent quiz attempts. A score of 2/2 completes a module. Earlier completions retain their IDs. Scored attempts begin with this upgrade. The simulation library includes eleven guided exhibits, each with a scenario decision and feedback.

Run `npm test` to check migrations, server scoring, submission retries and model metadata. See [the asset catalog and change list](blender/README.md) for the original scenes, animations and file inventory.

The Node server runs locally. npm run build produces the corresponding hosted Worker using the same API and a D1 database binding. Schema migrations are in drizzle/.


## Deploying the terminal

On the hosted Sites Worker, the live DNS command calls Google Public DNS over HTTPS. The two inventory commands display fixed sample reports. Type `status` to see the active DNS transport.

On a Node deployment, run the app behind your HTTPS reverse proxy. Set CIPHER_TRUST_PROXY=1 only behind a proxy you control that replaces forwarded host and protocol headers. The local server listens on the loopback interface. To route DNS diagnostics through SSH, provision a dedicated Linux account on your own SSH host. Put backend/ssh-command.mjs and backend/dns.mjs in /opt/cipherschool on that host. Install Node.js there. Bind the diagnostics public key to a forced command in that account’s authorized_keys, using the actual absolute path to Node on that machine:

```text
restrict,command="/usr/bin/node /opt/cipherschool/ssh-command.mjs" ssh-ed25519 YOUR_DIAGNOSTICS_PUBLIC_KEY
```

On the Node app host, install the OpenSSH client. Configure a host alias with HostName, User, IdentityFile, IdentitiesOnly yes, and a known_hosts entry verified against the remote host fingerprint. Set CIPHER_SSH_HOST to that alias before starting Node. If using a dedicated SSH config file, set CIPHER_SSH_CONFIG to its absolute path. Store the private key outside the repository.

The browser submits a DNS lookup over HTTPS. The Node server sends only a validated domain on SSH stdin to the fixed handler. Test with `status` and `check dns example.com`. A failed SSH connection returns an error. The Sites Worker build uses HTTPS directly, so deploying it requires no SSH credentials.

## Deploying frontend on Vercel and backend on Render

1. **Deploy the backend on Render** using [render.yaml](render.yaml):
   - Create a new Blueprint or Web Service in Render from this GitHub repository (`Hameme21/cipher-school`).
   - Render uses `node backend/server.mjs`, `HOST=0.0.0.0`, `CIPHER_TRUST_PROXY=1`, Node `22.13.0`, and health check `/api/health`.
   - Note: Render's Free plan uses an ephemeral filesystem (`/tmp/cipherschool-data`); attach a persistent disk (Starter plan or higher) and point `CIPHER_DATA_DIR` to its mount path to keep SQLite data across restarts.
2. **Deploy the frontend on Vercel** using [vercel.json](vercel.json) and [api/proxy.mjs](api/proxy.mjs):
   - Import the GitHub repository into Vercel.
   - Add the environment variable `BACKEND_URL` set to your Render backend URL (for example, `https://cipherschool-api.onrender.com`) and deploy.
   - Vercel serves `public/` statically and proxies `/api/*` through `/api/proxy` on the same origin so `HttpOnly; SameSite=Lax; Secure` session cookies work cleanly.
3. **Allow the Vercel origin on Render:**
   - Set `FRONTEND_ORIGIN` in Render's environment variables to your Vercel URL (for example, `https://cipher-school.vercel.app`) so `POST` origin checks and CORS allow your frontend.
