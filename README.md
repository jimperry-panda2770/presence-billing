# Presence Billing

The pages for a private family app. No records are stored here. The app does nothing until someone on its private list signs in.

- `config.js` is the only file to edit. It holds the script address and the sign-in client ID. Both are meant to be public.
- To update the app, upload the new files over the old ones. Keep your own `config.js`.
- `version.js` holds the version, the update notes and any steps for an admin. Raise it with every update. `version.json` is only for phones still on 4.1.
- `kit.js` and `kit.css` are parts shared with our other apps: feedback, updates, Help, themes and read aloud.
- `reader/` is Tesseract, which reads the photos on the phone. Its license is in that folder.
