# CipherSchool scene catalog

Each row has an editable project in `blender/scenes/<name>.blend`, a browser model in `public/assets/models/<name>.glb`, and a transparent Cycles render in `public/assets/images/<name>.webp`. Open the project in Blender 5.3 and play frames 1–145 at 24 fps to inspect the six-second loop. Object transforms carry the animations. The materials use procedural geometry and solid colors.

| Name | Scene | Animated or interactive behavior |
| --- | --- | --- |
| hero | Shield, two workstations, server racks, firewall, switch, globe and telemetry panels | Shield rotation and lift, globe rotation, five packet routes, floating panels, pulsing route lights and server activity |
| network | Client, switch, router and server | Packet delivery across a gateway or directly across the local network |
| osi | Seven named layers | The stack opens and closes. A sending or receiving trace identifies the current layer |
| dns | Browser, resolver, root, TLD and authoritative server | A cached answer shortens the referral sequence |
| firewall | Client, firewall and server | A selected policy and destination port determine where the request stops |
| crypto | Plaintext, public key, ciphertext and private key | Follow a chosen symbol through a small illustrative public-key calculation |
| auth | User, application, identity service and second factor | Compare password-only and MFA decisions for a selected resource |
| phishing | Fictional email, link, attachment and reporting desk | Inspect the evidence and submit a multi-item report |
| web | Browser, application server and database | Trace a request through validation and record-level authorization |
| soc | Sensor, event store, analyst and alert | Correlate a policy change with a maintenance ticket and classify the alert |
| forensics | Source drive, working copy, digest comparison and custody ledger | Compare an intact or altered copy and document the decision |
| incident | Detection, containment, recovery and restored service | Follow a synthetic incident and evaluate the recovery evidence |

The equipment exhibits include embedded packet animations for use in Blender and standalone glTF viewers. In the school viewer, a scenario-specific path and moving signal follow the current pair of devices. Selecting an object displays its educational description. The same controls, written steps, and checkpoints are available with the rendered poster.

## Editing and rebuilding

The scenes are independently editable. Keep each educational object's custom `part` property when replacing its geometry so browser picking continues to work. Render the poster from the saved orthographic camera. Export glTF Binary with custom properties, cameras and animations enabled.

The procedural originals are in `build_assets.py` and `export_exhibits.py`. To regenerate a scene, run both files in the same Blender Python namespace and call `create_asset(name, project_directory)` with the absolute path to the CipherSchool root. Generation writes the matching source, model and poster. Use a separate output directory to preserve hand edits. From the project root, `blender -b --factory-startup -P blender/prepare_sources.py` prepares the exported projects to open in camera view. Blender is needed for asset editing only.

## Changed files

| Area | Files |
| --- | --- |
| Frontend | `public/index.html`, `public/academy.css`, `public/script.js`, `public/school.js`, `public/lab.js`, `public/curriculum.js`, `public/viewer.js` |
| 3D playback | `graphics/renderer.js` and generated `public/vendor/renderer.js` |
| Simulation engine and cases | `public/js/simulations/index.js`, `transport.js`, `protection.js`, `response.js` |
| Student records and server | `backend/api.mjs`, `backend/server.mjs`, `drizzle/0002_quiz_attempts.sql`, `drizzle/meta/_journal.json` |
| Build and verification | `build.mjs`, `package.json`, `package-lock.json`, `tests/academy.test.mjs` |
| Documentation and production assets | `README.md`, this catalog, the three Blender scripts above, and the 36 files listed by model name above |
