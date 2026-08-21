"""
Seed the Learn articles -- BUILD_PLAN.md Prompt 8, Slice D / #27.

First article, "How screening works", reviewed by the user end to end in
chat before being written here -- docs/PROMPT8_PLAN.md is explicit that
originality can't be verified by the author, so that review was the
actual gate, not a formality, same discipline as the glossary batches.

The next 13 articles (BUILD_PLAN's two named examples, P&L and
candlestick patterns, plus 11 more covering the rest of the fundamentals
/ technical / valuation / shareholding / corporate-actions / funds
surface area) were drafted together as one batch, written to a review
file, and approved by the user in full ("Approved, seed all 13 as-is")
before any of them were added below -- same actual gate as article 1,
just reviewed as a batch instead of one at a time, mirroring how
seed_glossary.py's second batch was handled after its first batch
established trust.

Every entry is checked against learning.FORBIDDEN_PHRASES before being
written, not just by the test suite afterward -- a bad row should fail
this script loudly rather than land in the database and wait for the
next test run to notice.

`content_markdown` never repeats the article's own `title` as a heading:
the Learn article page (frontend/src/app/learn/[slug]/page.tsx) renders
`title` as the page's own <h1>, so a "# How screening works" line inside
the body would be a second, redundant heading -- content here starts
directly from the body text, using ## for its own sections.

Idempotent: upserts by slug, safe to re-run after editing an entry's
wording.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/seed_articles.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import LearnArticle
from app.services.learning import find_forbidden_phrases

ARTICLES: list[dict[str, str]] = [
    {
        "title": "How screening works",
        "slug": "how-screening-works",
        "category": "screener",
        "content_markdown": (
            "A screen narrows a list of companies down to the ones that match "
            "a set of numeric conditions you choose. On this app, the list "
            "you're narrowing is the Nifty 250, and the conditions are built "
            "from figures already tracked for each company: things like "
            "return on equity, price-to-earnings, debt relative to equity, "
            "moving averages, or how much of a company promoters hold.\n"
            "\n"
            "## What kinds of conditions are available\n"
            "\n"
            "Every condition compares one metric for a company against a "
            "value you set. The metrics come from four groups:\n"
            "\n"
            "- **Fundamental** metrics describe the underlying business from "
            "its latest reported annual results: revenue, net profit, EPS, "
            "return on equity (ROE), return on capital employed (ROCE), net "
            "margin, debt to equity, and a few others.\n"
            "- **Valuation** metrics relate a company's share price to its "
            "fundamentals: P/E, P/B, and market capitalisation.\n"
            "- **Technical** metrics describe recent price and momentum: the "
            "closing price, trading volume, 50- and 200-day moving averages, "
            "RSI, and MACD.\n"
            "- **Shareholding** metrics come from the most recently reported "
            "ownership pattern: how much of the company promoters, foreign "
            "institutional investors (FIIs), domestic institutional investors "
            "(DIIs), and the public hold, plus what share of promoter holding "
            "is pledged.\n"
            "\n"
            "Each metric on the screener carries an ⓘ next to its name "
            "— selecting it opens a short definition, and the full "
            "[glossary](/learn) covers every metric this screener uses in "
            "more depth.\n"
            "\n"
            "## Building a set of conditions\n"
            "\n"
            "A single condition names a metric, a comparison, and a value "
            "— for example, ROE greater than or equal to 15. The "
            "comparisons available are greater than, greater than or equal "
            "to, less than, less than or equal to, equal to, not equal to, "
            "and between two values.\n"
            "\n"
            "Conditions can be combined into a group two ways: an **AND** "
            "group matches a company only if every condition in it is true; "
            "an **OR** group matches a company if any one condition in it is "
            "true. Groups can be nested, so a screen can express something "
            'like "(ROE above 15 AND debt to equity below 0.5) OR market cap '
            'above ₹1,00,000 Cr."\n'
            "\n"
            "## When a company is missing data\n"
            "\n"
            "A metric that hasn't been reported or ingested for a company is "
            "recorded as missing, not zero. A missing metric never satisfies "
            "a condition — it's excluded from that condition's match, "
            "never treated as a default match, and never displayed as a "
            "fabricated zero.\n"
            "\n"
            "## Presets\n"
            "\n"
            "The screener includes built-in presets — named, pre-built "
            "combinations of conditions covering common combinations like "
            "profitability, leverage, or ownership concentration. Opening a "
            "preset loads its conditions into the rule builder exactly as "
            "written, where they can be viewed, adjusted, or combined with "
            "additional conditions before running.\n"
            "\n"
            "## Where the numbers come from\n"
            "\n"
            "Results are matched against a snapshot of each company's "
            "figures refreshed on a regular schedule, not fetched fresh on "
            "every screen. The results page states when that snapshot was "
            "last refreshed.\n"
            "\n"
            "## Saving and sharing a screen\n"
            "\n"
            "A set of conditions can be saved and shared as a link, which "
            "reopens the same rule builder with the same conditions loaded "
            "— reopening it re-runs the screen against the current "
            "snapshot. Results can also be exported as a CSV or spreadsheet "
            "file."
        ),
    },
    {
        "title": "How to read a P&L",
        "slug": "how-to-read-a-pl",
        "category": "fundamentals",
        "content_markdown": """A profit and loss statement (P&L), also called an income statement,
reports what a company earned and spent over a period — a quarter or a
financial year — and what was left over at the end. Unlike a balance
sheet, which is a snapshot at one date, a P&L covers a stretch of time.

**Revenue** sits at the top: the money a company earned from its core
business during the period, before any costs are subtracted. From
revenue, a P&L works down through several layers of expense.
**Operating profit** — revenue minus the direct costs of running the
business, such as raw materials, employee costs, and other operating
expenses — is what's left before accounting for depreciation, interest,
and tax. Dividing operating profit by revenue gives the **operating
profit margin (OPM)**, a percentage that shows how much of every rupee
of revenue a company kept before those later charges.

Below operating profit come **depreciation** (the accounting charge for
wearing down physical assets like plant and machinery over their useful
life) and **finance costs** (interest paid on borrowings). What remains
after subtracting both is **profit before tax (PBT)**. Subtracting tax
gives **net profit** (also called profit after tax, or PAT) — the
figure that ultimately belongs to shareholders.

**Earnings per share (EPS)** divides net profit by the number of shares
outstanding, expressing profit on a per-share basis rather than as a
single company-wide number — useful for comparing profitability across
companies of different sizes, or across a single company's own results
over time regardless of any share count changes.

**Net margin** — net profit divided by revenue — shows what share of
revenue ultimately became profit after every expense, including tax and
interest, is accounted for. Comparing operating margin to net margin
for the same period shows how much of a company's profitability comes
from the core business itself versus how much is affected by
depreciation, debt costs, and tax.

A P&L is reported for both a full financial year (annual) and each
quarter, and this app shows both: annual figures reveal the underlying
trend over several years, while quarterly figures show more recent,
shorter-term movement — useful for spotting a change in trajectory
before a full year has closed. A single quarter can also be unusually
high or low for reasons that even out over a year, such as a large
one-time cost, which is part of why both views matter together.""",
    },
    {
        "title": "What candlestick patterns mean",
        "slug": "candlestick-patterns",
        "category": "technical",
        "content_markdown": """A candlestick is a way of charting one trading session's price
behaviour in a single shape. Each candle has a body, showing the range
between the opening and closing price, and often thin lines above and
below called wicks (or shadows), marking the session's high and low. If
the close was above the open, the body is typically shown in one
colour (often green); if the close was below the open, it's shown in
another (often red). A row of candles side by side, one per session,
forms a candlestick chart — the same underlying open/high/low/close
data as an ordinary line chart, just displayed with more structure per
period.

Certain recurring candle shapes are commonly given names and
interpretations by chart readers, though every one of them is a
description of *what already happened* in a session, not a
prediction of what happens next.

A **doji** has a very small or nonexistent body — the open and close
were close to or the same as each other, with the session's price
otherwise moving in both directions before settling near where it
started. It's commonly read as a session where demand and supply were
roughly balanced, without a clear direction winning out.

A **hammer** has a small body near the top of the session's range, with
a long lower wick and little or no upper wick — the price fell well
below the open at some point during the session before recovering to
close near it. A **shooting star** is close to the mirror image: a
small body near the bottom of the range with a long upper wick, meaning
the price rose well above the open before falling back by the close.

An **engulfing pattern** spans two candles: the second candle's body
fully covers the first candle's body in the opposite direction — a
large candle in one direction immediately following a smaller candle in
the other. It's commonly read as a sign that whichever side (demand or
supply) was dominant in the first session lost ground abruptly in the
second.

Candlestick patterns describe shape, not certainty — the same shape can
appear in very different contexts (a strong trend, a narrow trading
range, around a results announcement) and chart readers commonly weigh
a pattern together with other context, such as trading volume or where
it appears relative to recent highs and lows, rather than reading a
single candle in isolation.""",
    },
    {
        "title": "Understanding the balance sheet",
        "slug": "understanding-the-balance-sheet",
        "category": "fundamentals",
        "content_markdown": """A balance sheet is a snapshot of what a company owns and owes at a
single point in time — typically the end of a financial year or
quarter — unlike a P&L, which covers a period. It's built around one
identity that always holds: **assets equal liabilities plus equity**.
Everything a company has (assets) was funded either by money it owes to
others (liabilities) or by money contributed by and retained for
shareholders (equity).

**Assets** are split into non-current and current. Non-current assets
are things a company expects to hold and use for more than a year —
plant, property, equipment, and intangible assets like patents or
brand value. Current assets are expected to convert to cash within a
year: inventory, trade receivables (money owed by customers), and cash
itself.

**Liabilities** follow the same split. Non-current liabilities are
obligations due beyond a year, most commonly long-term borrowings.
Current liabilities are due within a year — trade payables (money owed
to suppliers), short-term borrowings, and similar near-term
obligations.

**Equity** (also called shareholders' equity or net worth) is what
remains for shareholders after every liability is subtracted from every
asset. It's made up of share capital (the face value of shares issued)
and reserves and surplus (accumulated profit retained in the business
over time, plus other reserves), rather than being a single number
pulled from anywhere else on the statement.

Several figures used elsewhere on this app come directly from the
balance sheet. **Book value per share** is total equity divided by
shares outstanding — what would be left per share if, hypothetically,
every asset were sold at its recorded value and every liability paid
off. **Debt to equity** divides total borrowings by total equity,
showing how much of a company's funding comes from debt relative to
shareholder capital. **Total assets**, divided by revenue or by equity,
feeds into asset turnover and the equity multiplier, two of the three
components this app's DuPont breakdown uses to decompose ROE.

Because a balance sheet is a snapshot, not a flow, comparing the same
line item across several reporting dates — rather than reading a single
date in isolation — is what shows whether a company's asset base,
borrowing, or equity is growing, shrinking, or holding steady over
time.""",
    },
    {
        "title": "Reading a cash flow statement",
        "slug": "reading-a-cash-flow-statement",
        "category": "fundamentals",
        "content_markdown": """Net profit, reported on the P&L, is an accounting figure — it includes
non-cash items like depreciation and can recognise revenue before cash
is actually received. A cash flow statement instead tracks money
actually moving in and out of a company over a period, split into three
categories.

**Cash flow from operating activities** covers cash generated or used
by the core business — starting from net profit, then adjusting for
non-cash items (adding back depreciation, for instance, since it
reduced profit but involved no actual cash outflow) and for changes in
working capital, such as receivables and inventory increasing or
decreasing. A company can report a healthy net profit while operating
cash flow is weak, if a large share of that profit is sitting in unpaid
customer receivables rather than in cash.

**Cash flow from investing activities** covers cash spent on or
received from long-term assets — purchasing plant and equipment,
acquiring another business, or buying and selling financial
investments. This is commonly negative for a growing company, since
expanding the asset base requires spending cash, and that alone isn't
a negative signal by itself; it needs to be read alongside what the
investment is funding.

**Cash flow from financing activities** covers cash exchanged with
shareholders and lenders: raising or repaying debt, issuing new shares,
paying dividends, or a company repurchasing its own shares. A company
paying down borrowings shows a cash outflow here even though it's
reducing its liabilities — a case where the cash flow statement and the
balance sheet move in connected but different directions.

The three figures added together give the **net change in cash** for
the period — the amount a company's cash balance actually increased or
decreased by, reconciling directly to the cash figure reported on the
balance sheet at the start and end of that period.

Reading all three sections together, rather than any single one alone,
is what makes a cash flow statement useful: a company can be profitable
on paper (P&L), report a strong asset base (balance sheet), and still
show weak or negative operating cash flow if profit isn't converting
into cash — a divergence the P&L and balance sheet alone don't reveal.""",
    },
    {
        "title": "What ROE and ROCE tell you",
        "slug": "roe-and-roce",
        "category": "fundamentals",
        "content_markdown": """Return on equity (ROE) and return on capital employed (ROCE) both
measure how effectively a company turns the capital invested in it
into profit, but each defines "capital" differently, and the
difference is what makes them complementary rather than
interchangeable.

**ROE** is net profit divided by total shareholders' equity, expressed
as a percentage. It measures return specifically on the capital
shareholders have contributed and retained in the business, after
every other claim on the company — debt repayment, tax — has already
been accounted for in arriving at net profit.

**ROCE** is operating profit divided by capital employed (broadly,
total assets minus current liabilities), expressed as a percentage. It
measures return on the full capital base funding the business — both
equity and debt — before the effect of how that capital happens to be
financed. Because it uses operating profit rather than net profit,
ROCE is also unaffected by a company's tax rate or its finance costs,
making it more directly comparable across companies with different
capital structures.

The relationship between the two is informative on its own. A company
with **ROE well above ROCE** is typically using a meaningful amount of
debt: borrowing costs less than the returns generated on that
borrowed capital, and the gap between the two enlarges the return left
over for shareholders specifically. This app's DuPont breakdown, shown
on each company's detail page, decomposes ROE into exactly three
factors that explain where that return comes from: **net margin** (how
much profit is kept per rupee of sales), **asset turnover** (how much
revenue is generated per rupee of assets), and **equity multiplier**
(how many rupees of assets are funded by each rupee of equity — the
leverage effect). Multiplying the three together reconstructs ROE,
making visible whether a given ROE is driven mainly by profitability,
by efficient use of assets, by leverage, or by some combination.

Both figures are calculated from a single reporting period's numbers,
so a one-off event — a large asset sale, a major write-down — can move
either sharply in a way that doesn't reflect an ongoing change. Reading
either across several periods, rather than one period alone, shows
whether a given level is typical for that company or an outlier.""",
    },
    {
        "title": "How P/E and P/B relate to price",
        "slug": "pe-and-pb",
        "category": "valuation",
        "content_markdown": """Price-to-earnings (P/E) and price-to-book (P/B) are both **valuation
multiples** — they express a company's share price as a multiple of
some other per-share figure, rather than describing the business
itself the way a margin or growth figure does.

**P/E** divides share price by earnings per share (EPS). A P/E of 20
means the market price is 20 times the company's most recent annual
per-share earnings. Because P/E relates price to a single year of
profit, it can move sharply when earnings change even if the share
price itself hasn't, and it's undefined or negative for a company
reporting a loss, since the denominator is zero or negative in that
case.

**P/B** divides share price by book value per share (total
shareholders' equity divided by shares outstanding — the accounting
value of what would remain for shareholders if every asset were sold
at its recorded value and every liability paid off). Unlike P/E, which
relates price to a flow — one period's earnings — P/B relates price to
a stock: a balance-sheet figure at a single point in time.

Neither multiple means the same thing across every industry. A
capital-light business — one that owns comparatively few physical
assets relative to its earnings, such as a software or services
company — will often show a low book value and therefore a
structurally higher P/B than a capital-heavy business like a
manufacturer or a bank, even with otherwise similar profitability. The
same is true of P/E: industries with different typical growth rates
and capital needs have historically traded at different typical P/E
ranges, which is why comparing a company's P/E or P/B against others in
the same industry, rather than against the market as a whole, is more
common practice than comparing across unrelated sectors.

Both multiples combine two things: a company's own fundamentals
(earnings, book value) and the price the market currently assigns to
those fundamentals. Because of that second half, P/E and P/B are
inherently different in character from a fundamentals-only metric like
ROE or a margin — they move whenever the share price moves, even on a
day when nothing about the underlying business has changed.""",
    },
    {
        "title": "Reading moving averages, RSI, and MACD",
        "slug": "moving-averages-rsi-macd",
        "category": "technical",
        "content_markdown": """Moving averages, RSI, and MACD are all **technical indicators** —
figures calculated purely from a security's own past price (and
sometimes volume) history, rather than from anything reported about
the underlying business. This app calculates and displays four:
the 50-day and 200-day simple moving averages, the 14-period Relative
Strength Index (RSI), and MACD together with its signal line.

A **simple moving average (SMA)** is the average closing price over a
fixed number of the most recent sessions — the 50-day SMA averages the
last 50 sessions' closes, the 200-day SMA the last 200. Because it's an
average, a moving average changes more slowly than the price itself,
smoothing out day-to-day movement to show the broader direction
underneath it. The 50-day SMA reacts to recent price change faster than
the 200-day SMA, simply because it's averaging over a shorter window.

**RSI (Relative Strength Index)** measures the size of a security's
recent gains relative to its recent losses over a set window — 14
sessions, in this app's case — and expresses the result as a number
between 0 and 100. A higher RSI reflects a period where gains have been
larger or more frequent than losses; a lower RSI reflects the reverse.
RSI is commonly described using the terms "overbought" (conventionally,
above 70) and "oversold" (conventionally, below 30) — labels for how
one-sided recent price movement has been over that window, not a
statement about where the price is headed from here.

**MACD (Moving Average Convergence Divergence)** is the difference
between two exponential moving averages of price — conventionally the
12-period and 26-period EMAs — plotted as its own line. An exponential
moving average weights recent sessions more heavily than older ones,
so it responds to new price movement faster than a simple moving
average does. The **MACD signal line** is a further exponential moving
average — conventionally 9-period — of the MACD line itself, one step
removed from price. Because MACD combines two moving averages with
different speeds, it reflects both the current trend and how that
trend's momentum is changing, which a single moving average alone
doesn't capture.

All of these indicators describe *what price has already done*, over
whichever window they're calculated across — none of them incorporate
anything about a company's revenue, profit, or balance sheet. That's
also their limitation: a change in the underlying business shows up in
price only after the market has reacted to it, and a technical
indicator built purely from price will always be reading that reaction
after the fact, not the underlying event itself.""",
    },
    {
        "title": "Understanding shareholding patterns and promoter pledging",
        "slug": "shareholding-patterns-and-pledging",
        "category": "shareholding",
        "content_markdown": """Every listed Indian company discloses, on a quarterly basis, exactly
who holds its shares, broken into four standard categories: **promoter**
holding (the company's founders, their families, and entities they
control), **FII** holding (Foreign Institutional Investors — overseas
institutional entities registered to hold positions in Indian markets), **DII**
holding (Domestic Institutional Investors — India-registered entities
such as mutual funds, insurance companies, and banks), and **public**
holding (everyone else, including individual retail investors). The
four categories together always account for the entirety of a
company's outstanding shares.

Because this is disclosed quarterly rather than continuously, a
shareholding pattern reflects a specific reporting date, not a live
figure — the trend across several reporting dates over time is more
informative than any single date read alone, since a change of a few
percentage points can happen gradually or can happen all at once, and
only comparing dates shows which.

**Promoter pledging** is a separate figure reported alongside promoter
holding: the percentage of a promoter's own shares that have been
pledged — used as collateral against a loan taken by the promoter or a
related entity, rather than by the company itself. A pledge means those
particular shares now also secure someone else's borrowing. If the
value of the pledged shares falls significantly, or the loan isn't
serviced, the lender holding the pledge can act on that pledge, which
can include disposing of the pledged shares, to recover what's owed. This app flags a company's promoter
pledge level when it crosses a set threshold — a factual disclosure
about a mechanism that exists in the shareholding data, not an
assessment of the company itself, and the flag appears the same way
regardless of the reason a particular promoter chose to pledge shares.

Reading shareholding data usefully means treating each category as
what it actually measures: promoter holding shows ownership
concentration and how much of the company insiders continue to hold;
institutional holding (FII plus DII) shows how much of the company is
held by entities that, by regulation, disclose their positions and
generally have research and due-diligence processes behind their
holdings; and public holding is simply the residual category — neither
a positive nor a negative signal in itself, since it captures every
individual and entity not otherwise classified.""",
    },
    {
        "title": "What corporate actions are",
        "slug": "what-corporate-actions-are",
        "category": "corporate-actions",
        "content_markdown": """A corporate action is an event initiated by a company that changes
something structural about its shares or distributes something to
shareholders — distinct from ordinary day-to-day trading, and reported
separately from a company's financial results.

A **dividend** is a direct cash payment to shareholders, usually
expressed per share (for example, ₹5 per share) or, in some Indian
disclosures, as a percentage of a share's face value. Dividends are
declared by a company's board and paid to whoever holds shares as of a
specified record date; not every company pays one, and among those that
do, the amount and frequency vary company to company and year to year.

A **stock split** divides each existing share into a larger number of
shares at a proportionally lower face value — a 1:2 split turns one
₹10 face-value share into two ₹5 face-value shares, for instance. A
split changes the number of shares outstanding and the price per share
proportionally, without changing the total value of what a shareholder
holds or anything about the underlying business; splits are typically
carried out to bring a high per-share price back into a more commonly
traded range.

A **bonus issue** gives existing shareholders additional shares free of
charge, in a fixed ratio to what they already hold — a 1:1 bonus gives
one new share for every share already owned. Like a split, a bonus
issue increases the number of shares outstanding without shareholders
paying anything or the company's underlying value changing; the
difference is technical (a bonus issue capitalises reserves into share
capital on the balance sheet, where a split simply subdivides existing
face value), but the practical effect on a shareholder's holding is
similar.

A **rights issue** offers existing shareholders the opportunity to
purchase additional new shares, usually at a discount to the prevailing
market price, in proportion to what they already hold. Unlike a bonus
issue, a rights issue is optional and requires payment — it's a way for
a company to raise fresh capital directly from its existing
shareholder base.

Because splits and bonus issues change the number of shares
outstanding without changing anything about the business, historical
price data needs to be adjusted for them to stay comparable over time —
otherwise a split would appear as a sudden, artificial price drop in a
chart. This app stores close prices already split- and bonus-adjusted
for exactly that reason, so a corporate action in a company's history
doesn't show up as a false price movement.""",
    },
    {
        "title": "How mutual fund past-performance ratings work",
        "slug": "fund-past-performance-ratings",
        "category": "funds",
        "content_markdown": """Each mutual fund on this app can carry a rating, shown as a number out
of a maximum (for example, "4 of 5"), together with a basis string that
states plainly what the number measures. That basis is shown as real
text everywhere the rating appears, deliberately — the rating exists to
classify a fund's **historical** returns and volatility relative to
similar funds, and is labelled that way explicitly rather than left to
be read as anything more than that.

A rating like this is typically derived from a fund's returns over
several past time periods, adjusted for the volatility (how much the
fund's value has fluctuated) it took to achieve those returns, and
compared against other funds in the same category — since a fund
investing in, say, small companies is naturally more volatile than one
investing in large, established ones, and comparing across dissimilar
categories wouldn't be meaningful. A fund with a higher rating has
historically shown a more favourable combination of return and
volatility within its own category over the measured window; a fund
with a lower rating has shown a less favourable one over that same
window.

The rating is recalculated periodically as new return data becomes
available, so a fund's rating can and does change over time as its
more recent performance is incorporated and its oldest measured period
rolls off. A fund with no rating shown is not the same as a poorly
rated one — it means the fund hasn't been rated at all, commonly
because it's too new to have enough historical data for the calculation,
and this app displays "not rated" rather than treating an absent
rating the same as a low one.

Because every part of the calculation looks backward — at return and
volatility that has already happened — a rating is, by construction, a
description of the past. It says nothing directly about a fund's
underlying holdings today, its current expense structure, or what
conditions the fund might face going forward, and none of those are
captured by the number itself.""",
    },
    {
        "title": "Market capitalisation and what it measures",
        "slug": "market-capitalisation",
        "category": "valuation",
        "content_markdown": """Market capitalisation ("market cap") is a company's current share price
multiplied by its total number of shares outstanding — the combined
value the market currently assigns to every share of the company put
together, expressed in rupees (this app shows it in ₹ crore).

Because it's built from share price, market cap moves every time the
price moves, even when nothing about the underlying business has
changed that day — the same distinction that applies to any
price-derived figure like P/E or P/B. It also changes independently of
price whenever the share count itself changes: a bonus issue or a
stock split increases shares outstanding while decreasing price
proportionally, leaving market cap essentially unchanged by the action
itself, while a fresh share issuance (such as a rights issue) increases
both the share count and, typically, the total capital in the business.

Market cap is commonly used to group companies into broad size
categories — large-cap, mid-cap, and small-cap are the most common
terms, referring to companies ranked by market cap from largest to
smallest within a market. India's securities regulator periodically
publishes rankings that classify listed companies into these
categories for regulatory purposes such as mutual fund classification;
this app doesn't assign or display those specific regulatory
categories, but market cap itself — the underlying figure they're based
on — is available as a screener metric and shown on every company's
detail page.

Market cap measures the market's collective current valuation of a
company as a whole — it is not the same as how much cash a company
holds, how much revenue it generates, or how much it would cost to
acquire every one of its physical assets. Two companies with identical market
caps can differ enormously in revenue, profitability, debt, or asset
base; market cap alone describes size as the market currently prices
it, not the composition of what's being priced.""",
    },
    {
        "title": "What 52-week highs and lows indicate",
        "slug": "52-week-highs-and-lows",
        "category": "technical",
        "content_markdown": """A 52-week high is the highest price a share has traded at over the
preceding 52 weeks (one year); a 52-week low is the lowest. Both are
simply the maximum and minimum of the price series over a rolling
one-year window — as each new trading day is added, the window's
oldest day drops off, so the specific high or low being reported can
change as older extreme values roll out of range even without any new
extreme being set.

These figures are purely descriptive of where a share has traded
recently relative to its own history — they say nothing on their own
about why the price reached that level, or what has happened to the
underlying business since. A share can sit at its 52-week high after a
long, gradual rise or after a single sharp jump on a specific piece of
news; the 52-week high figure alone doesn't distinguish between the
two. The same applies at the low end.

**Trading volume** — the number of shares that changed hands in a
session — is a separate figure often read alongside price extremes.
Rising volume alongside a price move (in either direction) is commonly
read as showing the move involved a relatively large amount of
participation from the market, compared with the same size of price
move occurring on unusually low volume, where fewer shares changed
hands to produce it. Volume by itself doesn't indicate direction; it
describes how much trading activity accompanied whatever price movement
already happened.

On this app, a company's period high and low (shown alongside its price
chart) are calculated over whatever date range is currently selected —
1 month, 6 months, 1 year, 5 years, or the full history available —
rather than being fixed at exactly 52 weeks, so the same company can
show a different "period high" depending on which range is selected.
The specific 52-week convention described here corresponds to the 1-year
range.""",
    },
    {
        "title": "Understanding debt, leverage, and the equity multiplier",
        "slug": "debt-leverage-and-equity-multiplier",
        "category": "fundamentals",
        "content_markdown": """**Leverage** describes how much of a company's asset base is funded by
debt relative to shareholders' own capital (equity). A company can fund
its assets in only two ways — borrowing or equity — and leverage is a
way of describing the balance between the two.

**Debt to equity** is the most direct leverage figure: total borrowings
divided by total shareholders' equity, expressed as a multiple. A
debt-to-equity ratio of 0.5 means a company's borrowings amount to half
its shareholders' equity; a ratio of 2 means borrowings are twice
equity. A ratio of zero means a company carries no interest-bearing
debt at all, funding its entire asset base through equity alone.

The **equity multiplier** — total assets divided by total shareholders'
equity — measures the same underlying idea from a different angle: how
many rupees of assets a company holds for every rupee of shareholder
equity. An equity multiplier of 2 means a company's asset base is twice
the size of its equity, meaning half of those assets are funded by
liabilities of some kind rather than by shareholder capital. This is
one of the three factors this app's DuPont breakdown uses to decompose
ROE, alongside net margin and asset turnover — a higher equity
multiplier increases ROE for a given net margin and asset turnover,
since the same profit is being measured against a comparatively smaller
equity base.

Leverage isn't inherently high or low in some absolute sense — what
counts as a typical debt-to-equity ratio varies substantially by
industry. Businesses with large, stable, predictable cash flows (such
as some utilities or infrastructure companies) commonly carry more debt
relative to equity than businesses with more variable earnings, simply
because predictable cash flow makes consistent debt repayment more
feasible. Comparing a company's leverage against others in the same
industry, rather than against an unrelated one, is what makes the
comparison meaningful.

Leverage affects both sides of the DuPont decomposition at once: it can
raise ROE for a given level of underlying profitability, but it also
means a fixed obligation — interest, and eventually principal — has to
be paid regardless of how the business performs in a given period,
which is a different kind of consideration from the return figure
alone.""",
    },
    {
        "title": "5-Stage DuPont ROE Decomposition",
        "slug": "dupont-analysis-5-stage",
        "category": "fundamentals",
        "content_markdown": """Return on equity measures how much net income a company produces per rupee
of shareholder equity, but a single aggregate percentage does not reveal
which operational or financial factors drove the result. The 5-stage
DuPont decomposition separates return on equity into five distinct
multiplicative drivers:

1. **Tax Burden** = Net Income / Earnings Before Tax (EBT). Measures the
proportion of pre-tax profit retained after corporate taxes.
2. **Interest Burden** = EBT / Earnings Before Interest and Taxes (EBIT).
Reflects how much operating profit remains after financing charges. A
value closer to 1.0 indicates minimal interest drag.
3. **Operating Margin** = EBIT / Revenue. Captures core operating
efficiency before financing and tax considerations.
4. **Asset Turnover** = Revenue / Total Assets. Indicates the efficiency
with which capital equipment and operational assets generate top-line
sales.
5. **Financial Leverage** = Total Assets / Shareholders' Equity. Measures
the degree to which assets are funded by liabilities rather than equity.

## The Mathematical Identity

Multiplying all five factors together simplifies algebraically back to
Net Income / Equity:

$$\\text{ROE} = \\left(\\frac{\\text{Net Income}}{\\text{EBT}}\\right) \\times \\left(\\frac{\\text{EBT}}{\\text{EBIT}}\\right) \\times \\left(\\frac{\\text{EBIT}}{\\text{Revenue}}\\right) \\times \\left(\\frac{\\text{Revenue}}{\\text{Assets}}\\right) \\times \\left(\\frac{\\text{Assets}}{\\text{Equity}}\\right)$$

## Interpreting Changes Over Time

Separating ROE into these components allows an analyst to distinguish
between quality improvements (such as widening operating margins or
accelerating asset turnover) and balance-sheet leverage expansions
(where higher borrowing inflates return on equity while increasing
solvency commitments).""",
    },
    {
        "title": "Discounted Cash Flow (DCF) & Intrinsic Valuation",
        "slug": "dcf-valuation-and-intrinsic-value",
        "category": "valuation",
        "content_markdown": """Discounted cash flow (DCF) models estimate the intrinsic value of a
company based on the present value of the cash flows it is expected to
generate in future operating periods.

## Free Cash Flow to Firm (FCFF)

The baseline cash flow metric used in institutional DCF analysis is Free
Cash Flow to Firm (FCFF), which represents the cash available to all
capital providers (both equity holders and debt providers) after meeting
all operating expenses, taxes, working capital changes, and required
capital expenditures:

$$\\text{FCFF} = \\text{EBIT} \\times (1 - t) + \\text{D\\&A} - \\Delta\\text{NWC} - \\text{CapEx}$$

Where:
- $t$ is the effective corporate tax rate.
- $\\text{D\\&A}$ is depreciation and amortisation (non-cash charge added
back).
- $\\Delta\\text{NWC}$ is the net change in non-cash working capital.
- $\\text{CapEx}$ represents cash outflows for property, plant, and
equipment.

## The Discount Rate: WACC

Future cash flows are discounted back to the present day using the
Weighted Average Cost of Capital (WACC), which reflects the blended cost
of equity and post-tax debt:

$$\\text{WACC} = \\left(\\frac{E}{V} \\times K_e\\right) + \\left(\\frac{D}{V} \\times K_d \\times (1 - t)\\right)$$

Where $K_e$ is estimated using the Capital Asset Pricing Model (CAPM):
$K_e = R_f + \\beta \\times (R_m - R_f)$.

## Terminal Value and Enterprise Value

Because a company can operate indefinitely, cash flows beyond the explicit
discrete forecast period (typically 5 or 10 years) are captured via the
Terminal Value (TV), commonly computed using the Gordon Growth formula:

$$\\text{Terminal Value} = \\frac{\\text{FCFF}_{n+1}}{\\text{WACC} - g}$$

Adding the discounted discrete cash flows to the discounted terminal
value yields the Enterprise Value. Deducting net debt (total debt minus
cash and equivalents) produces the estimated Equity Value, which is
divided by the total diluted share count to arrive at the estimated per-share
intrinsic value.""",
    },
    {
        "title": "Reverse DCF and Market-Implied Growth",
        "slug": "reverse-dcf-growth-expectations",
        "category": "valuation",
        "content_markdown": """Standard DCF modeling requires forecasting forward growth rates to compute
an estimated fair value. A **Reverse DCF** reverses this mathematical
process: it takes the current market price (CMP) as a given input and
solves for the forward cash flow growth rate that the market price
implicitly prices in.

## The Reverse DCF Equation

By setting the DCF intrinsic value per share equal to the Current Market
Price, the model solves for the annual growth rate $g$ required over the
next 5 to 10 years:

$$\\text{Current Market Price} = \\sum_{t=1}^{n} \\frac{\\text{FCFF}_0 \\times (1 + g)^t}{(1 + \\text{WACC})^t} + \\frac{\\text{Terminal Value}}{(1 + \\text{WACC})^n} - \\text{Net Debt per Share}$$

## Evaluating Implied Expectations

Reverse DCF provides a framework for analyzing market expectations:

- If a company's market price implies a 28% annual cash flow growth rate
for the next decade, while the broader industry is expanding at 11%,
the market is pricing in substantial market share gains and margin
expansion.
- Conversely, if a mature business with steady cash generation has a market
price implying only 3% forward growth, market expectations are
comparatively modest.

Comparing the market-implied growth rate against historical revenue
growth, addressable market size, and industry economics offers an
objective lens on the assumptions embedded in current trading prices.""",
    },
    {
        "title": "Forensic Accounting, Beneish M-Score & Distress Models",
        "slug": "forensic-accounting-beneish-piotroski-altman",
        "category": "forensics",
        "content_markdown": """Forensic accounting models evaluate reported financial statements to detect
statistical anomalies in earnings quality, working capital movements, and
balance sheet solvency.

## Beneish M-Score (Earnings Manipulation)

Developed by Professor Messod Beneish, the M-Score is a probabilistic
model designed to detect whether a company's financial results exhibit
patterns historically associated with earnings manipulation.

The 5-factor Beneish model evaluates:
- **SGI (Sales Growth Index)**: Ratio of current-year sales to prior-year
sales.
- **GMI (Gross Margin Index)**: Ratio of prior-year gross margin to
current-year gross margin. A value above 1.0 signals deteriorating margins.
- **AQI (Asset Quality Index)**: Proportion of non-current assets other than
tangible PP&E. Rising AQI indicates capitalisation of operating costs.
- **LVGI (Leverage Index)**: Ratio of total debt to total assets.
- **TATA (Total Accruals to Total Assets)**: Accruals calculated as
$(\\text{Net Income} - \\text{Cash Flow from Operations}) / \\text{Total Assets}$.

$$\\text{M-Score} = -4.84 + 0.920 \\times \\text{DSRI} + 0.528 \\times \\text{GMI} + 0.404 \\times \\text{AQI} + 0.892 \\times \\text{SGI} + 0.115 \\times \\text{DEPI} - 0.172 \\times \\text{SGAI} + 4.037 \\times \\text{TATA} + 0.0327 \\times \\text{LVGI}$$

An M-Score greater than **-1.78** suggests a higher statistical
probability of accounting distortions.

## Altman Z''-Score (Solvency & Distress)

Adapted for emerging markets and non-manufacturing firms, the Altman
Z''-Score assesses balance sheet distress through four weighted financial
ratios:

$$Z'' = 6.56 \\times X_1 + 3.26 \\times X_2 + 6.72 \\times X_3 + 1.05 \\times X_4$$

Where:
- $X_1 = \\text{Working Capital} / \\text{Total Assets}$
- $X_2 = \\text{Retained Earnings} / \\text{Total Assets}$
- $X_3 = \\text{EBIT} / \\text{Total Assets}$
- $X_4 = \\text{Book Value of Equity} / \\text{Total Liabilities}$

Z''-Score zones:
- **Distress Zone**: $Z'' < 1.10$
- **Grey Zone**: $1.10 \\le Z'' \\le 2.60$
- **Safe Zone**: $Z'' > 2.60$

## Piotroski F-Score (Fundamental Health)

The Piotroski F-Score evaluates 9 discrete fundamental signals across
profitability, leverage, and operating efficiency. Each passing metric
adds 1 point, yielding a total score from 0 (weakest) to 9 (strongest).""",
    },
    {
        "title": "Tax-Loss Harvesting and Capital Gains Rules in India",
        "slug": "tax-loss-harvesting-and-capital-gains",
        "category": "funds",
        "content_markdown": """Tax-loss harvesting involves realizing capital losses in an equity portfolio
to offset taxable capital gains realized within the same fiscal year,
reducing overall tax liability under the provisions of the Indian Income
Tax Act.

## Equity Capital Gains Taxation in India

Equity securities and equity-oriented mutual funds held in India are
subject to two distinct tax regimes based on holding period:

- **Short-Term Capital Gains (STCG - Section 111A)**: Applies to listed
equity shares and equity mutual funds held for less than 12 months. Taxed
at a flat rate of **20%** (plus applicable surcharge and cess).
- **Long-Term Capital Gains (LTCG - Section 112A)**: Applies to listed
equity securities held for 12 months or longer. Taxed at **12.5%** on net
gains exceeding the annual statutory exemption limit of **₹1,25,000**.

## Set-Off and Carry Forward Provisions

Under Sections 70 and 71 of the Income Tax Act:
1. **Short-term capital losses** can be set off against both short-term
capital gains and long-term capital gains.
2. **Long-term capital losses** can only be set off against long-term
capital gains (they cannot offset short-term gains).
3. Unabsorbed capital losses can be carried forward for up to **8 consecutive
assessment years**, provided the income tax return is filed on or before
the prescribed due date under Section 139(1).

## Implementation Considerations

Tax-loss harvesting is typically evaluated toward the close of the
financial year (prior to March 31). Investors calculate net realized
profits and selectively exit positions currently trading below their
acquisition cost to neutralize taxable gains while maintaining asset
allocation parameters.""",
    },
    {
        "title": "Relative Rotation Graphs (RRG) & Sector Momentum",
        "slug": "relative-rotation-graphs-sector-alpha",
        "category": "technical",
        "content_markdown": """Relative Rotation Graphs (RRG) illustrate the relative strength and
momentum of multiple sectors or individual securities against a common
benchmark (such as the Nifty 50 or Nifty 500) on a single two-dimensional
chart.

## The Two Axes of RRG

1. **J-DK RS-Ratio (Horizontal Axis)**: Measures the relative performance
of a sector relative to the benchmark. A reading above 100 indicates that
the sector is outperforming the benchmark over the measured window.
2. **J-DK RS-Momentum (Vertical Axis)**: Measures the rate of change
(velocity) of the RS-Ratio. A reading above 100 means the sector's
relative strength is accelerating.

## The Four Rotation Quadrants

As market cycles progress, sectors typically trace a clockwise rotation
through four quadrants:

- **Leading (Top Right)**: RS-Ratio > 100 and RS-Momentum > 100. Strong
relative strength with positive, accelerating momentum.
- **Weakening (Bottom Right)**: RS-Ratio > 100, but RS-Momentum < 100.
Still outperforming the benchmark, but relative momentum is decelerating.
- **Lagging (Bottom Left)**: RS-Ratio < 100 and RS-Momentum < 100.
Underperforming the benchmark with deteriorating momentum.
- **Improving (Top Left)**: RS-Ratio < 100, but RS-Momentum > 100.
Currently underperforming, but relative momentum is turning upward and
building strength.

Analyzing these trajectories helps identify rotational shifts across
cyclical, defensive, and high-beta industry groups over multi-month
periods.""",
    },
]


def _check(entry: dict[str, str]) -> None:
    hits = find_forbidden_phrases(entry["content_markdown"])
    if hits:
        raise ValueError(
            f"{entry['slug']}.content_markdown contains forbidden phrase(s) {hits} -- "
            "content must stay strictly definitional (BUILD_PLAN.md Prompt 8)."
        )


db = SessionLocal()

for entry in ARTICLES:
    _check(entry)

    article = db.query(LearnArticle).filter(LearnArticle.slug == entry["slug"]).one_or_none()
    if article is None:
        article = LearnArticle(
            title=entry["title"],
            slug=entry["slug"],
            content_markdown=entry["content_markdown"],
            category=entry["category"],
        )
        db.add(article)
        print(f"  created: {entry['slug']}")
    else:
        article.title = entry["title"]
        article.content_markdown = entry["content_markdown"]
        article.category = entry["category"]
        print(f"  updated: {entry['slug']}")

db.commit()

count = db.query(LearnArticle).count()
print(f"Seeded {len(ARTICLES)} article(s). Total rows in content.learn_articles: {count}")
