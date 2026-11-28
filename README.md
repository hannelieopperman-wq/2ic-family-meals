# 2IC Family Meals

A shared meal plan for a family holiday. One calendar, one day at a time, big type, English and Afrikaans. No sign-in: each plan has its own secret link.

- `index.html` is the whole page. It talks to one small function and nothing else.
- `supabase/functions/family-meals` is that function. It can only read and write the menus and typed shopping lines for the plan whose secret code it is given.
- `supabase/migrations/0001_family_meals.sql` creates the one table. It has row level security on and no policies, so nothing outside the function can read it.

This project is deliberately separate from the household's budget, grocery and tax apps. It shares no address, no database and no sign-in with them.

Open `index.html?k=demo` to try the page with a private copy kept on your own device.

## Reusing it for another outing

1. Make a new row in `family_meals` with a new secret code (copy the settings from the old plan, empty `plan`).
2. Change the title and dates in the plan's settings.
3. Close the old plan by setting `settings.main.closed` to `true`: its link then shows "This plan is closed".
