// RIG Store bodies — DRAFT, pending Ron's stamp. Do not deploy.
//
// Direct-sales store for Reserve Investment Group. Every funnel surface
// (QR codes, book inserts, mailers, lead magnets, social bios) points at
// these pages on reserveinvestmentgroup.com — never at Amazon or any
// third-party storefront. Checkout is Stripe Payment Links: $0 upfront,
// per-transaction percentage only, reached exclusively from these pages.
//
// STACK-AGNOSTIC BY DESIGN: this file is the copy source of truth. If the
// site moves to Webflow, lift the HTML bodies and the checkout URLs below
// verbatim — nothing here depends on Next.js.
//
// CHECKOUT LINK SLOTS: every buy button href comes from CHECKOUT below.
// Each value is a PLACEHOLDER until the matching Stripe Payment Link is
// created (5-minute activation steps live in the build report:
// ~/workspace/your_files/rig-products/rig-store-build-report-2026-11-06.md).
// Paste each live Stripe URL over its placeholder — one edit per slot,
// nowhere else. Never hard-code a Stripe URL anywhere else in the site.
export const CHECKOUT = {
  // "If Something Happens to Me" — Family Emergency Organizer
  organizerPrint: "#checkout-pending-organizer-print", // $39.95 — collects email + shipping address
  organizerPdf: "#checkout-pending-organizer-pdf", // $24.00 — collects email
  organizerBundle: "#checkout-pending-organizer-bundle", // $49.00 — collects email + shipping address
  // Turning 65: The Medicare Decision Workbook (digital edition)
  turning65Workbook: "#checkout-pending-turning65-workbook", // $16.99 — collects email
  // The Merchant Money Kit (digital edition)
  merchantMoneyKit: "#checkout-pending-merchant-money-kit", // $24.99 — collects email
} as const;

// Microsoft Bookings — the same scheduling page the live /schedule route
// and the Organizer's in-book QR already use. Post-purchase next step.
export const BOOKINGS_URL =
  "https://outlook.office.com/book/ReserveInvestmentGroup1@reserveinvestmentgroup.com/?ismsaljsauthenabled";

const THEME_TOGGLE = `<div class="funnel-theme-control"><button aria-label="Toggle light or dark mode" class="theme-toggle" id="theme-toggle" type="button"><svg fill="none" id="theme-icon" viewbox="0 0 16 16"><path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3z" fill="currentColor"></path></svg><span>Theme</span></button></div>`;

const STORE_NOTE = `<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">Reserve Investment Group, Inc. · 1414 S. Green Rd Suite 105, South Euclid, OH 44121 · (216) 284-3615. Everything in this store is educational material published by Reserve Investment Group. Buying a book or workbook here does not create an advisory, agency, or client relationship, and nothing in these materials is legal, tax, financial, investment, or insurance advice for your specific situation. Secure checkout is handled by Stripe; Reserve Investment Group never sees or stores your full card number.</p>`;

const MEDICARE_NOTE = `<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">Educational information about how Medicare works — not a plan recommendation or enrollment guidance. Reserve Investment Group, Inc. is a private insurance agency and is not affiliated with the federal government or the federal Medicare program. Medicare plan availability, costs, and coverage vary by state and county and can change over time. Dollar figures in the workbook are CMS-published amounts for the year labeled; if a figure ever disagrees with Medicare.gov, Medicare.gov is right. For official information, visit Medicare.gov or call 1-800-MEDICARE (1-800-633-4227). Free, unbiased help is also available from OSHIIP, Ohio's State Health Insurance Assistance Program: 1-800-686-1578.</p>`;

/* ================= /store — index ================= */

export const STORE_INDEX_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 860px; text-align: center;">
<span class="badge">The Reserve Investment Group store</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">Plain-English workbooks, written by the people who answer our phones.</h1>
<p class="lede">No storefront middlemen and no marketplace copies — everything here is sold by Reserve Investment Group, from this site, and delivered by us. Each book is an educational tool: it helps you organize what you have, understand what it means, and walk into your next conversation with your own numbers in hand.</p>
</div>
</section>
<section style="padding-top: 0;">
<div class="container">
<div class="grid-3">
<article class="path-card">
<span class="badge">Family organization</span>
<h3>"If Something Happens to Me"</h3>
<p><strong>The Family Emergency Organizer.</strong> A fill-in book that puts your policies, accounts, people, and wishes in one place — written down by you, while there is time to do it calmly.</p>
<ul>
<li>Print edition (spiral-bound, write-in): $39.95</li>
<li>Fillable PDF edition: $24</li>
<li>Print + PDF bundle: $49</li>
</ul>
<a class="btn btn-primary" href="/store/if-something-happens-to-me" style="margin-top: auto;">See the Organizer</a>
</article>
<article class="path-card">
<span class="badge">Medicare education</span>
<h3>Turning 65: The Medicare Decision Workbook</h3>
<p>The parts, the enrollment windows, the penalty traps, and the costs — with worksheets that let you decide on paper before you decide for real.</p>
<ul>
<li>Digital workbook (fillable PDF): $16.99</li>
<li>Education only — no plan picks, no steering</li>
</ul>
<a class="btn btn-primary" href="/store/turning-65-workbook" style="margin-top: auto;">See the workbook</a>
</article>
<article class="path-card">
<span class="badge">For business owners</span>
<h3>The Merchant Money Kit</h3>
<p>A swipe-fee tracker and money log that teaches you to read your own processing statements and compute the one number that describes your business: your effective rate.</p>
<ul>
<li>Digital kit (fillable PDF): $24.99</li>
<li>Your statements, your numbers — no one else's</li>
</ul>
<a class="btn btn-primary" href="/store/merchant-money-kit" style="margin-top: auto;">See the kit</a>
</article>
</div>
</div>
</section>
<section class="section-surface">
<div class="container" style="max-width: 860px;">
<div class="section-header">
<span class="eyebrow">In the works</span>
<h2>More from the workbench</h2>
<p>These are written and in production. Join any of our free lists and we will tell you the day each one opens here — they will be sold on this page, nowhere else first.</p>
</div>
<div class="grid-3">
<article class="card">
<h3>"Know What You Own"</h3>
<p>The Annuity Owner's Workbook — a plain-English way to read the annuity contract you already have: what it promises, what it charges, and what questions to ask about it.</p>
<p><strong>Coming soon</strong></p>
</article>
<article class="card">
<h3>25 Questions</h3>
<p>The book edition of our most-requested guide: the 25 questions your financial advisor hopes you never ask — expanded, with worksheets.</p>
<p><strong>Coming soon</strong></p>
</article>
<article class="card">
<h3>Social Security, Translated</h3>
<p>An annual plain-English booklet on how Social Security benefits work — claiming ages, spousal benefits, and the rules that surprise people.</p>
<p><strong>Coming soon</strong></p>
</article>
</div>
</div>
</section>
<section>
<div class="container" style="max-width: 760px; text-align: center;">
<h2>Every purchase ends the same way: with an open door.</h2>
<p>Each product closes with an invitation to a free, no-obligation review with our team — bring the book, bring your questions. Buying anything here never obligates you to book one, and booking one never obligates you to buy anything else.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-primary btn-lg" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer">Book a free review</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/if-something-happens-to-me ================= */

export const ORGANIZER_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 860px;">
<span class="badge">Family organization · Reserve Investment Group</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">"If Something Happens to Me"</h1>
<p class="lede"><strong>The Family Emergency Organizer.</strong> Everything your family would need to find — your policies, your accounts, your people, your wishes — written down in one place, by you, while there's time to do it calmly.</p>
<p>If something happened to you this week, the people you love would need answers fast: Which insurance policies exist, and where are they? Which accounts, at which banks? Who is the attorney, the accountant, the person to call first? For most families, those answers live in one person's memory. This book exists so they don't have to.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the Organizer</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education and organization only · Not a legal document · Secure checkout by Stripe</p>
</div>
</section>
<section style="padding-top: 0;">
<div class="container" style="max-width: 860px;">
<div class="section-header left">
<span class="eyebrow">What's inside</span>
<h2>119 pages of guided, fill-in structure</h2>
<p>Work section by section, in pencil, at your own pace. Most families finish a section a month — a half-finished book is still the most useful document in the house.</p>
</div>
<div class="grid-2">
<article class="card">
<h3>Sections 1–2 · Coverage &amp; accounts</h3>
<p>Records for every life, annuity, health, disability, and long-term care policy; employer coverage; bank and credit union accounts — with a "last four digits only" rule that keeps the book safe to keep at home.</p>
</article>
<article class="card">
<h3>Sections 3–4 · Debts &amp; your business</h3>
<p>What is owed, to whom, and what happens to it — plus a business continuation page for owners, so the plan for the business is written down too.</p>
</article>
<article class="card">
<h3>Sections 5–6 · People &amp; papers</h3>
<p>The contacts who matter (attorney, accountant, agents, clergy), where the originals of your will, deeds, and directives actually live, and a medications &amp; medical snapshot for the first responders and family who'd need it.</p>
</article>
<article class="card">
<h3>The back of the book</h3>
<p>A "Start Here" page for the family member holding the book, the first-48-hours checklist, a Protection Review prep checklist, a veterans page, and an Annual Update Log for the once-a-year walk-through that keeps the book current.</p>
</article>
</div>
</div>
</section>
<section class="section-surface">
<div class="container" style="max-width: 860px;">
<div class="section-header">
<span class="eyebrow">The five safety rules</span>
<h2>Built to be safe to keep</h2>
</div>
<div class="steps-row" style="grid-template-columns: repeat(3, 1fr);">
<div class="step-item"><div class="step-num">1</div><p><strong>Last four only.</strong> No full account numbers, no passwords, no full Social Security numbers — anywhere in the book.</p></div>
<div class="step-item"><div class="step-num">2</div><p><strong>It points; it isn't.</strong> The book indexes where your documents live. It never pretends to be a will or a legal instrument.</p></div>
<div class="step-item"><div class="step-num">3</div><p><strong>Store it like it matters.</strong> The book maps your financial life — keep it in a safe, a fireproof box, or your attorney's office, and tell one trusted person where it is.</p></div>
</div>
</div>
</section>
<section id="buy">
<div class="container" style="max-width: 860px;">
<div class="section-header">
<span class="eyebrow">Choose your edition</span>
<h2>One book, three ways to own it</h2>
<p>Every edition is the same 119-page organizer. The PDF is personalized with your family's name and carries a pass-it-on code worth $10 off a copy for another family.</p>
</div>
<div class="grid-3">
<article class="path-card">
<h3>Print edition</h3>
<p>Spiral-bound, lay-flat, made to be written in. Printed on demand and shipped to you.</p>
<p><strong style="font-size: var(--text-xl); color: var(--color-text);">$39.95</strong></p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerPrint}" data-checkout-slot="organizer-print">Buy the print edition — $39.95</a>
<p class="hero-microcopy">Printed on demand — please allow 5–10 business days for printing and delivery.</p>
</article>
<article class="path-card">
<h3>PDF edition</h3>
<p>The fillable PDF twin — type into it, print pages as you need them, start today.</p>
<p><strong style="font-size: var(--text-xl); color: var(--color-text);">$24</strong></p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerPdf}" data-checkout-slot="organizer-pdf">Buy the PDF edition — $24</a>
<p class="hero-microcopy">Delivered by email after checkout — see how delivery works on the confirmation page.</p>
</article>
<article class="path-card">
<h3>Print + PDF bundle</h3>
<p>The spiral book for the shelf and the fillable PDF for the desk — the edition most families choose.</p>
<p><strong style="font-size: var(--text-xl); color: var(--color-text);">$49</strong></p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerBundle}" data-checkout-slot="organizer-bundle">Buy the bundle — $49</a>
<p class="hero-microcopy">PDF arrives by email; the print copy is printed on demand (5–10 business days).</p>
</article>
</div>
<p class="hero-microcopy" style="text-align: center; margin-top: var(--space-6);">Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. We never see or store your full card number.</p>
</div>
</section>
<section class="section-navy">
<div class="container" style="max-width: 760px; text-align: center;">
<h2 style="color: var(--color-text-inverse);">The book ends with an invitation, not a pitch.</h2>
<p style="color: color-mix(in srgb, var(--color-text-inverse) 82%, transparent);">If a page raises a question you can't answer — a beneficiary you're unsure is current, a policy you can't put your hands on — that's what a Protection Review is for: a free, no-obligation conversation with our team. Bring the book; we'll work through the open items with you.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-inverse btn-lg" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer">Book a free Protection Review</a>
</div>
</div>
</section>
<section>
<div class="container" style="max-width: 760px;">
<div class="section-header">
<span class="eyebrow">Questions</span>
<h2>Before you buy</h2>
</div>
<details class="accordion-item">
<summary>Is this a legal document?<span class="chevron">+</span></summary>
<p>No. The Organizer is an organizational and educational tool. Nothing you write in it creates, changes, or replaces a will, trust, power of attorney, healthcare directive, or beneficiary designation. Beneficiary designations and account titling on file with your insurance company, bank, or custodian are what control those assets — the book helps you check what's on file and keep it current.</p>
</details>
<details class="accordion-item">
<summary>Is it safe to write our information in a book?<span class="chevron">+</span></summary>
<p>The book is designed around five safety rules: last four digits only, no passwords, no full Social Security numbers, and storage guidance on every section divider. It holds a map of your financial life — not the keys to it.</p>
</details>
<details class="accordion-item">
<summary>How does the PDF edition arrive?<span class="chevron">+</span></summary>
<p>After checkout, your personalized PDF — stamped with your family's name and your pass-it-on code — is delivered to the email address you used at checkout. If it hasn't arrived within one business day, call us at (216) 284-3615 and we'll resend it.</p>
</details>
<details class="accordion-item">
<summary>What if a family member needs their own copy?<span class="chevron">+</span></summary>
<p>Don't lend yours — yours has your name and your family's information in it. Your PDF carries a pass-it-on code worth $10 off any edition for another family, right here on this site.</p>
</details>
<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">Please read this first: this organizer is an organizational and educational tool published by Reserve Investment Group. It is not a legal document, and it does not provide legal, tax, financial, investment, or insurance advice or substitute for advice from a licensed attorney, tax professional, or financial professional about your specific situation. Laws differ by state and change over time. If you do not have a current will, power of attorney, or healthcare directive — or yours has not been reviewed in several years — we encourage you to work with a licensed attorney in your state to prepare or review those documents.</p>
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/turning-65-workbook ================= */

export const TURNING65_WORKBOOK_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 860px;">
<span class="badge">Medicare education · Reserve Investment Group</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">Turning 65: The Medicare Decision Workbook</h1>
<p class="lede">A fill-in guide to how Medicare works — the parts, the tradeoffs, the timeline, and the worksheets to decide on paper before you decide for real. <em>Medicare, translated.</em></p>
<p>Medicare is not hard because the rules are secret. The rules are published. Medicare is hard because nobody hands you the whole picture at once, in plain English, with a place to write your own answers down. That is what this workbook is for. Read it with a pencil: almost every chapter ends in a worksheet built around your doctors, your prescriptions, and your dates.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the workbook — $16.99</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education only · No plan recommendations · Ohio-licensed agency #1293258</p>
</div>
</section>
<section style="padding-top: 0;">
<div class="container" style="max-width: 860px;">
<div class="section-header left">
<span class="eyebrow">Inside the workbook</span>
<h2>Eleven chapters, one decision at a time</h2>
</div>
<div class="grid-2">
<article class="card">
<h3>The language &amp; the calendar</h3>
<p>Parts A, B, C, and D in plain English; your personal 7-month Initial Enrollment Period; the General and Special Enrollment Periods; and the fall Annual Enrollment Period — with a worksheet that finds your exact window.</p>
</article>
<article class="card">
<h3>The penalty traps</h3>
<p>The Part B and Part D late-enrollment penalties, the Part A buy-in penalty, and the HSA collision for people still working — the mistakes that follow you, explained before they can happen to you.</p>
</article>
<article class="card">
<h3>The two roads, side by side</h3>
<p>Original Medicare and Medicare Advantage compared on the same facts, plus Medigap's standardized letters decoded and Part D's formulary game explained — so you can run your own doctors and prescriptions through both roads.</p>
</article>
<article class="card">
<h3>Special situations &amp; the yearly habit</h3>
<p>Working past 65, COBRA and retiree coverage, what Medicare costs (CMS-published figures, labeled by year), the help programs many people never hear about, and the annual review habit that keeps your choice current.</p>
</article>
</div>
</div>
</section>
<section id="buy" class="section-surface">
<div class="container" style="max-width: 760px; text-align: center;">
<span class="eyebrow">Digital workbook</span>
<h2 style="margin-block: var(--space-4) var(--space-6);">$16.99 — delivered by email</h2>
<p>The full fillable workbook, personalized for your household. Six of its core worksheets are the same ones our Turning 65 Club members start with — the workbook takes you the rest of the way, chapter by chapter.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-primary btn-lg" href="${CHECKOUT.turning65Workbook}" data-checkout-slot="turning65-workbook">Buy the Turning 65 Workbook — $16.99</a>
</div>
<p class="hero-microcopy">Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. Your workbook is delivered to your checkout email; if it hasn't arrived within one business day, call (216) 284-3615.</p>
</div>
</section>
<section class="section-navy">
<div class="container" style="max-width: 760px; text-align: center;">
<h2 style="color: var(--color-text-inverse);">Finished the worksheets? Talk them through, free.</h2>
<p style="color: color-mix(in srgb, var(--color-text-inverse) 82%, transparent);">A Medicare Review is a free, no-obligation conversation with our team. Bring your completed workbook — your dates, your drug list, your doctor list — and the conversation starts focused instead of starting over.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-inverse btn-lg" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer">Book a free Medicare Review</a>
</div>
</div>
</section>
<section>
<div class="container" style="max-width: 760px;">
<div class="section-header">
<span class="eyebrow">Questions</span>
<h2>Before you buy</h2>
</div>
<details class="accordion-item">
<summary>Will this workbook tell me which plan to pick?<span class="chevron">+</span></summary>
<p>No — and be careful with anything that promises to. That decision depends on your doctors, your prescriptions, your budget, and your health, which no book has. What the workbook does is make sure that when you decide, you understand exactly what you are choosing between.</p>
</details>
<details class="accordion-item">
<summary>Are the dollar figures current?<span class="chevron">+</span></summary>
<p>Every dollar figure is a CMS-published amount, labeled with its year. Medicare's amounts are set each year and generally announced in the fall; where this edition prints a figure, it prints the most recent CMS-published amount available when the edition was prepared. If a number here ever disagrees with Medicare.gov, Medicare.gov is right.</p>
</details>
<details class="accordion-item">
<summary>I'm still working at 65. Is this for me?<span class="chevron">+</span></summary>
<p>Yes — Chapter 9 is devoted to exactly that: employer coverage, Special Enrollment Periods, COBRA, and the HSA rule that catches working people by surprise.</p>
</details>
${MEDICARE_NOTE}
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/merchant-money-kit ================= */

export const MERCHANT_KIT_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 860px;">
<span class="badge">For business owners · Reserve Investment Group</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">The Merchant Money Kit</h1>
<p class="lede"><strong>Swipe-Fee Tracker &amp; Small Business Money Log.</strong> Understand what card acceptance really costs your business — in plain English, with your own numbers.</p>
<p>Most owners can find the total their processor took last month. Far fewer can answer three simple questions about it: How much went to the banks and card networks, where no processor can change the price? How much was the processor's own markup? And how much was fees you do not recognize — and have never had explained? This kit teaches you to answer all three from your own statements.</p>
<p>It does not quote you a rate, and it does not promise you will pay less with anyone, including us. It teaches you to read your statement the way an auditor reads it — bucket by bucket, line by line — until your real number comes into focus.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the kit — $24.99</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education, not advice · Math, not promises · Bring your last three statements</p>
</div>
</section>
<section style="padding-top: 0;">
<div class="container" style="max-width: 860px;">
<div class="section-header left">
<span class="eyebrow">How the kit works</span>
<h2>Seven chapters, two worksheets, one real number</h2>
</div>
<div class="grid-2">
<article class="card">
<h3>Chapters 1–2 · The map</h3>
<p>Where the money goes in every card transaction — the three buckets — and the three ways you're charged: interchange-plus, tiered, and flat-rate, and what each reveals or hides.</p>
</article>
<article class="card">
<h3>Chapter 3 + Worksheet A · Statement Decoder</h3>
<p>A guided tour of a processing statement, section by section — then you transcribe your own statement into plain buckets, with a questions list to carry into any processor conversation.</p>
</article>
<article class="card">
<h3>Chapter 4 + Worksheet B · Your effective rate</h3>
<p>The single most useful number in the kit — your effective rate — and a twelve-month log that turns it into a habit, so you can see drift, seasonality, and change with your own eyes.</p>
</article>
<article class="card">
<h3>Chapters 5–7 · Questions &amp; the honest chapters</h3>
<p>Eight red flags framed as questions, with what a straight answer sounds like; surcharging and cash discounts explained honestly, with no recommendation; and what a real cost review examines — so you can tell the difference wherever you have that conversation.</p>
</article>
</div>
</div>
</section>
<section id="buy" class="section-surface">
<div class="container" style="max-width: 760px; text-align: center;">
<span class="eyebrow">Digital kit</span>
<h2 style="margin-block: var(--space-4) var(--space-6);">$24.99 — delivered by email</h2>
<p>The full kit as a fillable PDF: chapters, the Statement Decoder, and the twelve-month Effective Rate log. Work it with your last three statements and a pen.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-primary btn-lg" href="${CHECKOUT.merchantMoneyKit}" data-checkout-slot="merchant-money-kit">Buy the Merchant Money Kit — $24.99</a>
</div>
<p class="hero-microcopy">Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. Your kit is delivered to your checkout email; if it hasn't arrived within one business day, call (216) 284-3615.</p>
</div>
</section>
<section class="section-navy">
<div class="container" style="max-width: 760px; text-align: center;">
<h2 style="color: var(--color-text-inverse);">Want a second set of eyes on your statements?</h2>
<p style="color: color-mix(in srgb, var(--color-text-inverse) 82%, transparent);">Our Processing Cost Review is free, and it is exactly what this kit teaches you to do for yourself — done with you, on your statements. The review gives you a plain-English breakdown of what you paid and where it went. It comes with no obligation to change processors, and reading this kit doesn't obligate you to book it.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-inverse btn-lg" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer">Book a free Processing Cost Review</a>
</div>
</div>
</section>
<section>
<div class="container" style="max-width: 760px;">
<div class="section-header">
<span class="eyebrow">Questions</span>
<h2>Before you buy</h2>
</div>
<details class="accordion-item">
<summary>Will this kit lower my processing costs?<span class="chevron">+</span></summary>
<p>The kit makes no such promise, and neither do we. It shows you how to compute what you paid. Whether any change would lower, raise, or leave unchanged your total cost depends on your card mix, ticket size, contract terms, and equipment — your numbers, which the worksheets help you find.</p>
</details>
<details class="accordion-item">
<summary>What do I need to work the kit?<span class="chevron">+</span></summary>
<p>Your last three processing statements — three, not one, because one statement is a snapshot that can hide quarterly and annual fees — plus any separate equipment bill and a pen.</p>
</details>
<details class="accordion-item">
<summary>I'm not a numbers person. Is this over my head?<span class="chevron">+</span></summary>
<p>The kit was written for owners, not accountants. Every term is defined in plain English the first time it appears and again in the glossary, and every worked example uses round, fictional numbers so the arithmetic is easy to follow before you run your own.</p>
</details>
<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">This kit is for business education only. It teaches general concepts about how card processing fees are structured, how statements are organized, and how to calculate an effective rate from your own records. It is not accounting, legal, or tax advice, and not a recommendation to choose, keep, change, surcharge, discount, or reprice with any processor or program. Processing rules, network rules, and interchange categories change; the ranges and examples in the kit are illustrative teaching examples, not quotes, guarantees, or predictions of what you pay now or would pay under any other arrangement. No savings are promised or implied. Talk to your accountant, your attorney where contract or pricing questions are involved, and your processor before you change how you accept or price card payments.</p>
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/thank-you — post-purchase delivery =================
   One template for every product. Stripe redirects here after payment
   (the redirect URL per payment link is set in the build report's
   payment-link specs; a product query value, e.g. ?product=organizer-pdf,
   may be used later to personalize this page — the copy below is written
   to be correct for every product without it). */

export const STORE_THANK_YOU_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 760px;">
<div class="success-panel">
<div class="success-icon"><svg fill="none" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></path></svg></div>
<span class="badge">Order confirmed</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">Thank you — your order is in.</h1>
<p class="lede">Stripe has emailed your payment receipt. Here's what happens next, depending on what you bought:</p>
</div>
<div class="grid-2" style="text-align: left;">
<article class="card">
<h3>If you bought a digital edition</h3>
<p>Your personalized file — stamped with the name from your order — is prepared by our team and emailed to the address you used at checkout. Please allow up to one business day. If it hasn't arrived by then, check your spam folder, then call us at (216) 284-3615 and we'll resend it right away.</p>
</article>
<article class="card">
<h3>If you bought a print edition</h3>
<p>Print copies are printed on demand, one at a time — there is no warehouse shelf. Please allow 5–10 business days for printing and delivery to the shipping address from your order. Your PDF (bundle orders) arrives by email on the timeline at left.</p>
</article>
</div>
<p style="margin-top: var(--space-8); text-align: center;">Questions about your order? Call <a href="tel:2162843615"><strong>(216) 284-3615</strong></a> — a person answers.</p>
</div>
</section>
<section class="section-navy">
<div class="container" style="max-width: 760px; text-align: center;">
<h2 style="color: var(--color-text-inverse);">One more thing — the free step most buyers take next.</h2>
<p style="color: color-mix(in srgb, var(--color-text-inverse) 82%, transparent);">Every product in this store closes with the same invitation, because the books are built to surface questions: a beneficiary you're not sure is current, a Medicare date you want a second pair of eyes on, a statement line nobody has ever explained. The review is free, there's no obligation attached to it, and it works best with your book in hand.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-inverse btn-lg" href="/store/next-step">See your free next step</a>
</div>
</div>
</section>
<section>
<div class="container" style="max-width: 760px; text-align: center;">
<a class="btn btn-ghost" href="/store">Back to the store</a>
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/next-step — post-purchase review booking ================= */

export const STORE_NEXT_STEP_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container" style="max-width: 860px; text-align: center;">
<span class="badge">Your free next step</span>
<h1 style="margin-block: var(--space-5) var(--space-6);">Bring the book. We'll work through the open items.</h1>
<p class="lede">Each product in our store ends at the same place: a free, no-obligation review with the Reserve Investment Group team. Pick the one that matches what you bought — or whichever conversation you actually need. All three are free, all three run about 30 minutes, and none of them obligates you to anything.</p>
</div>
</section>
<section style="padding-top: 0;">
<div class="container">
<div class="grid-3">
<article class="path-card">
<span class="badge">For Organizer owners</span>
<h3>Protection Review</h3>
<p>Bring your Organizer. We'll go through the pages that raised questions — the beneficiary you couldn't confirm, the policy you couldn't find — and turn them into a short, clear list of what to fix and who to call.</p>
<a class="btn btn-primary" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer" style="margin-top: auto;">Book a Protection Review</a>
</article>
<article class="path-card">
<span class="badge">For workbook owners</span>
<h3>Medicare Review</h3>
<p>Bring your completed workbook — your dates, your prescription list, your must-keep doctors. We'll talk through how Medicare works against your actual situation, in plain English, with no plan pitch waiting at the end.</p>
<a class="btn btn-primary" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer" style="margin-top: auto;">Book a Medicare Review</a>
</article>
<article class="path-card">
<span class="badge">For kit owners</span>
<h3>Processing Cost Review</h3>
<p>Bring your statements and your worksheets. We'll decode them with you and give you a plain-English breakdown of what you paid and where it went — the same work the kit teaches, done together. No obligation to change processors.</p>
<a class="btn btn-primary" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer" style="margin-top: auto;">Book a Processing Cost Review</a>
</article>
</div>
<p class="hero-microcopy" style="text-align: center; margin-top: var(--space-6);">Prefer to talk first? Call <a href="tel:2162843615">(216) 284-3615</a> — a person answers.</p>
</div>
</section>
<section>
<div class="container" style="max-width: 760px; text-align: center;">
<h2>Not ready to book? That's fine too.</h2>
<p>The books work on their own — that was the point of writing them. The reviews are there for the questions the books surface, whenever they surface. This page will be here.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-ghost btn-lg" href="/store">Back to the store</a>
</div>
${MEDICARE_NOTE}
${STORE_NOTE}
</div>
</section>`;
