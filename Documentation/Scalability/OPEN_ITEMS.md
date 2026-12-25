# What is still open

Everything left from the scalability work, as of 25 December 2026. Done work is in
[SCALABILITY_AUDIT.md](SCALABILITY_AUDIT.md), under "Where things stand". When an item here is done, move it
there and delete it here.

## In progress: one Google search project per store

The biggest open item. Every store gets its own Google Cloud project for ACS, so stores no longer share
searches, publishing speed or the 4 million product ceiling. The plan, with everything still needed, is in
[ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md). It replaces item 1 below, and closes item 5 once
dev moves too.

Released on 24 December. The same day the two real clients, Moustache and Fashionista, moved to their own
projects, and a third project is ready for the next new store. All three are paid by "My Billing Account 2"
for now. On 25 December My Store and the WooCommerce store were deleted from the live site (not clients), and
the live site stopped relying on the old shared project at all: no setting names it, its login has no access
to it, and a new store that finds the stock empty waits for its own project. Still open, each waiting for the
owner:
- **Dev and the old shared project**, which is now dev's only. Dev was slimmed on 25 December to the WordPress
  store, Fashionista and My Store; their records in the old project are dev's catalogs (same store ids as
  the live ones), and Moustache's are deleted. Still to decide: whether dev keeps the old project or gets
  projects of its own (then the old project can be deleted; dev's Gemini key lives there too).
- **Google's increase form for "My Billing Account 2"**, postponed by the owner until everything is done. 3 of
  its 5 places are used: the next 3 new clients get a project, and a 4th would wait for Google. Send it by the
  second new client, as Google takes a few days.

## Requests and settings (no code)

These hold back more than any code change. The Google search quota is the main reason the shopper widget
scores 6 out of 10: it is shared by every store, so one busy store uses up the searches of all the others.

| # | What | Why it matters | Who, how long |
|---|---|---|---|
| 1 | Google limits: replaced by the per-store plan. Each store project asks Google for its own search limit (1,000 a minute), and "My Billing Account 2", which pays for client store projects, needs Google's increase form beyond 5 projects | Every chat error in the 150-shopper test was a refused search. The shared project's product quota caps Persona at about 7 large stores | Owner: the form, postponed until everything is done; needed before about the second new client, see [ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md) |
| 2 | Move the Gemini account to Tier 3, and check the OpenAI account's image limits | Tier 2 allows 15,000 images a day for all stores together; 10 large stores need about 20,000. Fashionista and Moustache Stores use OpenAI (the "Fast" engine), whose limits were not measured | Owner |
| 3 | Move the production database from Small to Medium (about $60 a month) before 5 large stores | Memory and disk speed for several large catalogs | Owner, a few minutes offline |
| 4 | Let Render add more than 4 web servers | Caps the widget at peak traffic: try-on, for one, is 96 at once per server, so 384 at most | Owner, a setting; costs a server each |
| 5 | Give persona-dev Stripe test keys, and decide its Google projects | persona-dev uses the production Stripe keys, so nothing can be paid from a developer's machine without touching production. Google: since 25 December dev's login reaches only the old shared project, which the live site no longer uses, so a publish from dev cannot touch the live site; whether dev moves to projects of its own (phase 7) is to be discussed | Hours, after the owner's decision |

## Code

| # | What | Why it matters | Size |
|---|---|---|---|
| 6 | Size charts (setup Tab 4) and the sizing tester's options slow down under load | The two merchant steps that still slow down: 43 s and 33 s with 40 merchants at once on 10 large stores, when every other step stays under 2 s (re-test of 21 December). Not yet looked into | To be measured first |
| 7 | The publish queue holds whole products (about 13 KB each) instead of product ids | A large publish fills the queue with copies of products the database already has. Ids alone make it 10 to 100 times smaller | About a day |
| 8 | Read Shopify stores with its bulk export instead of page by page | Scanning, publishing and the daily full read of a 54,000-product store take about 30 minutes page by page; the bulk export takes minutes | 3 to 4 days |
| 9 | One Google document per product, with its sizes inside, instead of one per size | About 10 times fewer documents: publishing about 10 times faster and far below Google's product quota. Size filtering in search must keep working | 1 to 2 weeks with testing; the riskiest item |
| 10 | A store's first publish through Google's bulk import from Cloud Storage | A 50,000-product store goes live in minutes instead of about an hour | 3 to 5 days |

Items 9 and 10 are for about 50 to 100 large stores; the others come before about 10.

## For the owner, a few minutes each

- [ ] On the live site: press **Add** on a product in the widget, and sign in to the dashboard.
- [ ] Optional: move persona-dev back from Small to Micro. It was raised for the 21 December re-test.

## When more try-ons at once are needed

Each server takes 96 try-ons at once; memory sets that number, not the processor (see
[Try-on capacity](SCALABILITY_AUDIT.md#try-on-capacity-22-december)). For more, move the web servers to a
bigger plan and raise `TRY_ON_MAX_CONCURRENT` on `personaai` to match: about 200 with 4 GB, about 400 with
8 GB. Measure the new size the same way before raising it.
