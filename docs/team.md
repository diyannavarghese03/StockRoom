# Team roles and module split

**Status: PROPOSED.** This becomes agreed when all three members approve the pull request that
adds it. To change anything, comment on the pull request before approving.

Team No 2 · StockRoom Phase 1 · Mentor: Shaurya Pandey · Release due 25 December 2026

## Members and roles

Every member owns modules (the code they build and present) and one team role (a job they do
for the whole team).

| Member | GitHub | Team role | What the role means |
|---|---|---|---|
| Victor Ikeh Chibundum | `ikehvictor` | **Repo and frontend lead** | Keeps CI green, manages deploys on Render, builds the shared app shell and screen components, and makes sure every pull request gets a reviewer within a day. |
| Nithiya Sri K | `NithiyaSriK22` | **Client lead** | Sends questions to Mr. Subramaniam, tracks his answers and the open points, writes the Friday 6 pm status note, and records client answers in `docs/decisions.md`. |
| Diya Anna Varghese | `diyannavarghese03` | **Design and quality lead** | Reviews the design document for testability, and keeps the acceptance checklist below up to date, with a test for each item before release. |

## Module owners

Each module has exactly one owner. The owner writes its code and tests, opens its pull requests,
and presents it at the review. Others may help, but the owner's account makes the commits.

| # | Module | Owner | Also covers | Week |
|---|---|---|---|---|
| 1 | **Organisation**: companies, sites, locations, users, roles, sign-in | Nithiya | `POST /api/v1/auth/login`; one company can never read another's data | 2 |
| 2 | **Item master**: items, variants, codes, units and conversions | Victor | `GET /api/v1/products?search=`; any entry in any unit the item allows, with no rounding loss | 2 |
| 3 | **Stock ledger**: immutable movements, stock on hand, grades | Nithiya | `GET /api/v1/stock?productId=`; never below zero; 50 parallel entries stay correct; good, seconds and scrap grades | 2 |
| 4 | **Receiving**: purchase orders and receipts | Nithiya | `POST /api/v1/receipts`; part receipts, over-receipt refused, weighbridge weights and the 0.5% check | 3 |
| 5 | **Transfers**: dispatch, in transit, receive | Diya | `POST /api/v1/transfers`, `POST /api/v1/transfers/{id}/receive`; cannot be received twice; shortfalls; yard transfer note (printed) | 3 |
| 6 | **Counts**: counts and approved adjustments | Diya | `POST /api/v1/counts`, `POST /api/v1/counts/{id}/approve`; blind counts; approval limits | 3 |
| 7 | **Data loader**: the client item file as a background job | Victor | BullMQ job; row-by-row report totalling 6,512; loading twice gives the same result | 2 |
| 8 | **Live updates**: stock changes on screen without a refresh | Victor | Socket.io events from the ledger; stock screens | 4 |

The client's own requirements add three pieces that sit on top of the modules above:

| Piece | Owner | Why with them |
|---|---|---|
| Cutting and offcuts | Diya | Cutting is a movement between lengths, like a transfer between items. Offcuts are found by location. |
| Seconds and scrap regrading, and the seconds and scrap statement (printed) | Nithiya | Grades live in the ledger. |
| Unit and conversion rules used by every screen | Victor | They belong to the item master. |

### Why this split

- **Balanced work.** Each person has a heavy module (Victor: data loader, Nithiya: ledger,
  Diya: transfers with cutting) and a fair share of the rest. Marks for Functionality are divided
  by each person's fair share of tasks, so an even split protects everyone.
- **Fewer hand-offs.** Organisation, ledger and receiving share the same tables, so one person
  builds them in order. Item master and the data loader share the unit rules, so one person owns
  both.
- **Week 2 is not blocked.** The first working slice (sign-in, one item, one receipt) needs
  modules 1, 2 and 4, which are split between Nithiya and Victor. All of them follow the design
  document.

## Order of work

1. **Design document approved** ([design.md](design.md); Victor drafts it as the LogicVeda task
   owner, and each of us checks their module's part). The data
   model, units and ledger rules must be agreed before code that depends on them is merged.
2. **Week 2:** organisation and ledger (Nithiya), item master and data loader (Victor), the
   transfer and count data model (Diya).
3. **Week 3:** receiving (Nithiya), transfers, cutting and counts (Diya), loading the client data
   on staging (Victor).
4. **Week 4:** live updates and screens (Victor), printed documents (Diya and Nithiya), testing
   the full acceptance checklist (all).

## Acceptance checklist

From the client's acceptance list. Each item has an owner who makes sure a test proves it.

| # | Accepted when | Owner |
|---|---|---|
| 1 | A user from another company cannot see any client record | Nithiya |
| 2 | Seconds and scrap never show as available to a showroom | Nithiya |
| 3 | 50 simultaneous entries on one item leave stock correct | Nithiya |
| 4 | Receive 2 t of 12 mm bar, issue by piece and by kilo, cut three bars: weight and pieces agree, offcuts in stock | Victor (units) and Diya (cutting) |
| 5 | A receipt beyond the ordered quantity is refused | Nithiya |
| 6 | A transfer cannot be received twice | Diya |
| 7 | The item file loaded twice gives the same result and a report totalling 6,512 | Victor |
| 8 | The seconds and scrap statement for a chosen date matches a hand count | Nithiya |
| 9 | A large count difference cannot be approved by a showroom manager | Diya |
| 10 | The client's own walkthrough passes | All |

## How we work together

The Git rules are in the [README](../README.md#how-we-work). In short: one branch per task,
a pull request reviewed by a teammate before merging, and commits from your own account.

| When | What | Who |
|---|---|---|
| Every day you work | Push at least one small commit of your own code. GitHub marks need 8 or more days. | Each of us |
| Within one day | Review a teammate's pull request when asked | Each of us |
| Monday | Weekly update to the mentor on LogicVeda | Each of us |
| Friday by 6 pm | Status note to the client | Nithiya |
| When blocked | Ask Veda, then the team chat, then the mentor's Questions board | Each of us |

To change an owner later, open a pull request that edits this file and get both teammates to
approve it. Whoever owns a module at the presentation is the one asked about it.
