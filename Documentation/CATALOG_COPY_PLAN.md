# Plan: a smaller catalog copy in our database

**Status:** to discuss. Nothing is built, and no option is chosen yet.
**Written:** 15 December 2026

## 1. The question

Persona keeps its own copy of every published catalog in the database (table `acs_catalog_mirror`).
It stores one row per product **plus one row per size**, so the same product data is saved many times.
Should we make this copy smaller, how, and when?

## 2. What we have today

| Where | What it holds | Used for |
|---|---|---|
| Merchant's store | The original products | Source of everything |
| Google (AI Commerce Search) | Full products, one record per size | Shopper search and chat results |
| Our database | The copy in this plan | See the list below |

Our copy is used for:

- **Step 5:** the published products table, with its search, filters and totals.
- **Agent catalog summary:** what the agent knows about a store's range and stock. Built from the main product rows only.
- **Publishing:** finding old products and sizes to take out of stock after a publish, and finding published products that have no image so they can be removed.
- **Automatic repair:** the background worker compares the copy with Google and corrects it.

Shopper search does **not** read this copy. It goes to Google.

### Measured size (production, 15 December 2026)

| Item | Value |
|---|---|
| Total size | 2.3 GB: 1.4 GB rows, 0.8 GB indexes, 0.07 GB overflow storage |
| Rows, all 4 stores | 551,055 |
| Rows for Fashionista alone | 534,115, for 53,914 products |

### What repeats (sample of 1,000 Fashionista products)

| Same on every size | Can differ by size, so must be kept |
|---|---|
| Brand, categories, size chart name | SKU, size, title ending, stock |
| | Price (332 of the 1,000 products have more than one) |
| | Image (1.33 per product on average) |
| | Size chart row (about 4 per product) |

Products have 8 sizes on average. The largest has 250.

## 3. The options

| | A. Leave it | B. Remove repeated text | C. One row per product |
|---|---|---|---|
| What changes | Nothing | Still one row per size, but shared data is stored only on the main product | One row per product, with its sizes in a list inside it |
| Size for a Fashionista-size store | About 2.3 GB | About 1 GB (rough estimate) | About 0.2 to 0.35 GB (estimate) |
| Rows for that store | 534,115 | 534,115 | 53,914 |
| Risk | None new | Low | Higher |
| Step 5 screen | Same | Same | Lists products, with sizes inside |
| How it saves data | Same | Same: each size is saved on its own | New: sizes must be merged into one row |

The sizes for B and C are calculated, not measured. Measure both on persona-dev before choosing.

### A. Leave it

Today's 4 stores work with the fixes released on 15 December. The limit is growth: the current Micro
database is recommended only up to 10 GB, which is about 4 to 6 large stores. A bigger database moves
that limit but costs more each month.

### B. Remove the repeated text

- Size rows stop storing brand, categories and chart name. Step 5 reads them from the main product row.
- Publishing, stock updates, deletions and repair keep working one size at a time, as now.
- **Watch for:** Step 5 search uses a text field that repeats the product's details on every size. If that
  text is shortened, searching by brand or category must still find the sizes through their main product.
- It does not reduce the number of rows, so repairs and totals get only a little faster.

### C. One row per product

- About 10 times fewer rows, so saving, repairs and the agent summary get faster too.
- Saving, removing, repairing, totals, filters and paging all have to be rebuilt for the new shape.

## 4. What could go wrong with C

| Part | Risk | Level | How we would prevent it |
|---|---|---|---|
| Agent catalog summary | A mistake could make the agent tell shoppers that nothing is in stock | High | Build the summary from both copies and compare before switching |
| Publishing | Products go to Google in groups of 100 records. One product's sizes can fall into two groups saved at the same moment, and one save could erase the other's sizes | High | Merge sizes inside the database, locking the product's row. Test with many saves at once |
| Removing old sizes | An old size stays for sale, or a current size is marked out of stock at Google, which shoppers would see | High | Keep the publish stamp for every size, not only for the product. Compare the old and new removal lists |
| Stock updates | Changes arrive for one size at a time and can overlap | Medium | The same locked merge |
| Automatic repair | Google can list a product's sizes far apart, so they must be put back together | Medium | Collect by product before replacing anything |
| Step 5 | Totals, filters, paging and search by a size's SKU were built for one row per size | Medium | Rebuild and test each one in the browser |
| Disk space | Both copies exist during the change, so usage goes up first. Supabase disks do not shrink, though freed space is reused | Low | Check free space first |

## 5. What is not affected

With any option: the widget's design, try-on, size charts, billing, accounts, and the products stored in
Google, as long as the removal step above is correct.

None of these options fixes Google's search quota, try-on capacity or the shared rate limits.

## 6. How we would build it (B or C)

1. Build the new copy on persona-dev and measure its real size.
2. Fill it from the existing copy. No full re-read from Google and no republishing by merchants.
3. Write to both copies, while the app still reads the old one.
4. Compare every product and size: stock, price, totals, agent summary and the removal list.
5. Load test with several merchants publishing and browsing at once.
6. Release to production, still reading the old copy, and repeat the comparison on real stores.
7. Switch reading to the new copy only when there are no differences.
8. Keep the old copy up to date so we can switch back. Delete it only after approval.

Each production step needs separate approval.

## 7. Recommendation

- **10 or more large stores expected soon:** C.
- **Fewer than that:** B.
- **No large stores expected for now:** A is safe. Decide before the third large store joins, so there is time to build and compare.

No option can be promised to be free of problems. The comparison and the way back are what keep
mistakes away from shoppers.

## 8. Decisions needed

1. How many stores of Fashionista's size do we expect in the next 3 months?
2. Is it fine for Step 5 to list products with their sizes inside, instead of one line per size? (Only for C.)
3. Do we prefer building this, or paying for a larger database for longer?
4. How long should both copies run side by side before we switch?
