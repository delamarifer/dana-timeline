# Dana timeline

A month-by-month planning calendar for the Dana coercive-control project, December 2026 through May 2027, built for working sessions where placement gets decided live.

## Using it

Open `index.html` through a local server, not by double-clicking the file.

```
cd dana-timeline && python3 -m http.server 8765
```

Then go to http://localhost:8765

- Drag an item onto a day, onto a "Sometime this month" strip, or back to the backlog.
- Click an item to edit its title, workstream, date or month, status, owner, notes, and the proposal milestone it serves.
- Dashed outline means proposed. Solid fill means decided.
- Click a legend chip to filter by workstream.
- "Six months" scrolls through all of them. "One month" is for presenting on a screen.
- Print gives one month per landscape page with the legend in the footer.

Edits save in the browser automatically. They are local to that browser, so nothing is shared until you export.

## The private layer

`data/events.json` is the committed, redacted version. It names no individual or organization that has not been contacted, because GitHub Pages sites are public.

`data/events.private.json` holds the same events plus one outreach item for each "Contact first" row of the stakeholder map, with real names. It is listed in `.gitignore` and must never be committed.

To use it in a session, open the site and press "Import JSON", then pick `data/events.private.json`.

## After a session

1. Press "Export JSON". The browser downloads `events.json`.
2. If the session used the private layer, save that download as `data/events.private.json` and redact the names before putting anything in `data/events.json`.
3. Commit `data/events.json` and `data/events.js` together, since the page reads the `.js` file.
4. Run `git status` and confirm no `.pdf`, `.xlsx` or `events.private.json` is staged.

"Reset to committed version" clears local edits and reloads the committed data.

## Writing conventions

No em dashes. No colons except in titles or before a list. "Cognitive neuroscience", never "cognitive science". "Account", not "construct".

## Still to do

- The proposal PDF is gitignored and was not parsed. Milestones here come from the project brief, so check them against the Timeline and Deliverables sections of `MIT_Saxe_Full_Proposal.pdf`.
- Confirm whether the Mattie Rhodes co-design call is 11 or 18 December 2026.
- The "Consider" and "Context" rows of the stakeholder map are not represented. Only "Contact first" rows became outreach items.
