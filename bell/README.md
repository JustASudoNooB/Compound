# The helper

A Cloudflare Worker for one person. It does two things for Compound:

- **It rings.** Compound sends it the alerts of the next two weeks, and it pushes each one to your devices at the right minute, even when the app is closed.
- **It lets Claude in.** It is an MCP server, so Claude can read your day and tick, add and log from any chat. Entries wait in a queue until Compound is open.

## Set it up

Use the button in Compound (Plan, **Connect Claude**), or deploy this folder yourself:

```bash
cd bell
npm install
npx wrangler deploy
```

Then open the address it prints and tap **Open Compound and connect**. It fits inside Cloudflare's free plan.

## Who can use it

The first device that connects becomes the owner. Its random key is needed for every call, and only a hash of that key is stored. Nobody can claim the helper after that. Claude uses a separate random address; anyone who has that address can read and write your plan, so treat it like a password.

## What it stores

| What | How long |
|---|---|
| The current plan and what is ticked | Replaced each time Compound sends it |
| Facts of each day (tasks, study numbers, habits, notes) | 21 days |
| What Claude saved | 120 days |
| Coming alerts and the push addresses of your devices | Until they are used or you turn them off |

To remove everything, press **Disconnect** in Compound, delete the Worker in the Cloudflare dashboard, and remove the connector in Claude.

## Test it

```bash
node tests/bell.test.js            # from the repo's main folder, no Cloudflare needed
cd bell && npx wrangler dev        # the real thing on localhost
```
