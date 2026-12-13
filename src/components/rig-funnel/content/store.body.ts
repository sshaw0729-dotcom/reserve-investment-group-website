// RIG Store bodies — copy and design stamped by Ron, Dec 5, 2026.
// Not deployed: checkout slots below are placeholders until the Stripe
// Payment Links are created.
//
// Direct-sales store for Reserve Investment Group. Every funnel surface
// (QR codes, book inserts, mailers, lead magnets, social bios) points at
// these pages on reserveinvestmentgroup.com — never at Amazon or any
// third-party storefront. Checkout is Stripe Payment Links: $0 upfront,
// per-transaction percentage only, reached exclusively from these pages.
//
// Retail copy: Claude copy pass, Dec 5, 2026 (final version in
// ~/workspace/goals/rig-ai-org-system/files/store-polish-pass-2026-12-05.md).
// Design: warm premium bookshop treatment (cream #f7f3ec field, navy
// #12233f, gold accent) scoped via .store-page in styles/funnel.css.
// Product photography: ChatGPT image set, Dec 5, 2026 (public/store/).
//
// CHECKOUT LINK SLOTS: every buy button href comes from CHECKOUT below.
// All five values are LIVE Stripe Payment Links (created Dec 5, 2026 in
// live mode for Reserve Investment Group Incorporated; mapping verified
// against the Dec 5 creation record and each URL returns HTTP 200).
// To change a link, edit it here — one edit per slot, nowhere else.
// Never hard-code a Stripe URL anywhere else in the site.
export const CHECKOUT = {
  // "If Something Happens to Me" — Family Emergency Organizer
  organizerPrint: "https://buy.stripe.com/8x2fZhfZychP8ATgYX1oI00", // $39.95 — collects email + shipping address
  organizerPdf: "https://buy.stripe.com/8x23cveVufu19EXbED1oI01", // $24.00 — collects email
  organizerBundle: "https://buy.stripe.com/bJe6oHaFe6Xv04n6kj1oI02", // $49.00 — collects email + shipping address
  // Turning 65: The Medicare Decision Workbook (digital edition)
  turning65Workbook: "https://buy.stripe.com/aFaaEXcNmgy56sL3871oI03", // $16.99 — collects email
  // The Merchant Money Kit (digital edition)
  merchantMoneyKit: "https://buy.stripe.com/6oUaEXbJifu1g3l0ZZ1oI04", // $24.99 — collects email
} as const;

// Microsoft Bookings — the same scheduling page the live /schedule route
// and the Organizer's in-book QR already use. Post-purchase next step.
export const BOOKINGS_URL =
  "https://outlook.office.com/book/ReserveInvestmentGroup1@reserveinvestmentgroup.com/?ismsaljsauthenabled";

const THEME_TOGGLE = `<div class="funnel-theme-control"><button aria-label="Toggle light or dark mode" class="theme-toggle" id="theme-toggle" type="button"><svg fill="none" id="theme-icon" viewbox="0 0 16 16"><path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3z" fill="currentColor"></path></svg><span>Theme</span></button></div>`;

const CHECK = `<svg fill="none" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"></path></svg>`;

const STORE_NOTE = `<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">Reserve Investment Group, Inc. · 1414 S. Green Rd Suite 105, South Euclid, OH 44121 · (216) 284-3615. Everything in this store is educational material published by Reserve Investment Group. Buying a book or workbook here does not create an advisory, agency, or client relationship, and nothing in these materials is legal, tax, financial, investment, or insurance advice for your specific situation. Secure checkout is handled by Stripe; Reserve Investment Group never sees or stores your full card number.</p>`;

const MEDICARE_NOTE = `<p class="compliance-note" style="max-width: 760px; margin: var(--space-8) auto 0;">Educational information about how Medicare works — not a plan recommendation or enrollment guidance. Reserve Investment Group, Inc. is a private insurance agency and is not affiliated with the federal government or the federal Medicare program. Medicare plan availability, costs, and coverage vary by state and county and can change over time. Dollar figures in the workbook are CMS-published amounts for the year labeled; if a figure ever disagrees with Medicare.gov, Medicare.gov is right. For official information, visit Medicare.gov or call 1-800-MEDICARE (1-800-633-4227). Free, unbiased help is also available from OSHIIP, Ohio's State Health Insurance Assistance Program: 1-800-686-1578.</p>`;

/* ================= /store — index ================= */

export const STORE_INDEX_BODY_HTML = `${THEME_TOGGLE}
<section class="hero store-hero">
<div class="container">
<div class="hero-grid">
<div class="hero-copy">
<span class="badge">The Reserve Investment Group store</span>
<h1>Get your money house in order.</h1>
<p class="lede">Plain-language tools for families and small business owners. Pull up a chair, grab a pen, and finally know where things stand.</p>
<div class="hero-actions">
<a class="btn btn-inverse btn-lg" href="#shelf">Shop the shelf</a>
<a class="btn btn-lg" href="tel:2162843615" style="border: 1px solid var(--color-text-inverse); color: var(--color-text-inverse);">Call (216) 284-3615</a>
</div>
</div>
<div class="hero-media"><img src="/store/store-hero.jpg" alt="The three RIG books on a table: If Something Happens to Me, Turning 65, and The Merchant Money Kit"></div>
</div>
</div>
</section>
<div class="trust-strip">
<div class="container">
<span>${CHECK} Made in Cleveland, Ohio</span>
<span>${CHECK} Digital editions emailed within one business day</span>
<span>${CHECK} Print ships in 5 to 10 business days</span>
<span>${CHECK} Secure checkout by Stripe</span>
</div>
</div>
<section id="shelf" style="padding-top: var(--space-16);">
<div class="container">
<div class="section-header">
<span class="eyebrow">Shop the shelf</span>
<h2>Pick your tool. Three guides. Each one does one job well.</h2>
</div>
<div class="grid-3">
<article class="path-card">
<div class="card-img"><img src="/store/organizer-cover.jpg" alt="The If Something Happens to Me Family Emergency Organizer, a navy spiral-bound book with a gold house key design"></div>
<span class="badge">For your family</span>
<h3>"If Something Happens to Me"</h3>
<p><strong>The Family Emergency Organizer.</strong> One binder with everything your family would need if you could not tell them yourself.</p>
<ul>
<li>Print edition: $39.95</li>
<li>Fillable PDF edition: $24</li>
<li>Print + PDF bundle: $49</li>
</ul>
<a class="btn btn-primary" href="/store/if-something-happens-to-me" style="margin-top: auto;">See the Organizer</a>
</article>
<article class="path-card">
<div class="card-img"><img src="/store/turning-65-cover.jpg" alt="Turning 65: The Medicare Decision Workbook, a cream book with large navy numerals"></div>
<span class="badge">For turning 65</span>
<h3>Turning 65: The Medicare Decision Workbook</h3>
<p>Learn how Medicare works and how to think through your choice, at your own pace.</p>
<ul>
<li>Digital workbook (PDF): $16.99</li>
<li>Education only — no plan picks, no steering</li>
</ul>
<a class="btn btn-primary" href="/store/turning-65-workbook" style="margin-top: auto;">See the workbook</a>
</article>
<article class="path-card">
<div class="card-img"><img src="/store/merchant-kit-cover.jpg" alt="The Merchant Money Kit, a navy book with a gold card and receipt design"></div>
<span class="badge">For your business</span>
<h3>The Merchant Money Kit</h3>
<p>Read your card processing statement line by line and see what you are actually paying.</p>
<ul>
<li>Digital kit (PDF): $24.99</li>
<li>Your statements, your numbers — no one else's</li>
</ul>
<a class="btn btn-primary" href="/store/merchant-money-kit" style="margin-top: auto;">See the kit</a>
</article>
</div>
</div>
</section>
<section class="section-surface">
<div class="container" style="max-width: 960px;">
<div class="section-header">
<span class="eyebrow">Fulfillment</span>
<h2>How it gets to you.</h2>
</div>
<div class="steps-row" style="grid-template-columns: repeat(3, 1fr);">
<div class="step-item"><div class="step-num">1</div><p><strong>Pick your format.</strong> Print, PDF, or both — every edition is the same book inside.</p></div>
<div class="step-item"><div class="step-num">2</div><p><strong>Digital arrives by email.</strong> PDF editions are emailed to you within one business day of your order.</p></div>
<div class="step-item"><div class="step-num">3</div><p><strong>Print ships direct.</strong> Print copies are printed on demand and shipped to you in 5 to 10 business days.</p></div>
</div>
<p style="text-align: center; margin-top: var(--space-10);">Every purchase closes with an invitation to a free, no-obligation review with our team — bring the book, bring your questions. Buying never obligates you to book one.</p>
<div class="hero-actions" style="justify-content: center;">
<a class="btn btn-primary btn-lg" href="${BOOKINGS_URL}" target="_blank" rel="noopener noreferrer">Book a free review</a>
</div>
</div>
</section>
<section>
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
<section class="section-surface">
<div class="container" style="max-width: 760px; text-align: center;">
<span class="eyebrow">Who we are</span>
<h2 style="margin-block: var(--space-4) var(--space-6);">Made in Cleveland. Built to be used.</h2>
<p>We are Reserve Investment Group, a Cleveland, Ohio company. We make plain-language tools for the moments when money gets real. A family emergency. A 65th birthday. A statement nobody can read. Plain words, start to finish.</p>
<p style="margin-top: var(--space-6);">Questions about an order or a book? Email <a href="mailto:info@reserveinvestmentgroup.com"><strong>info@reserveinvestmentgroup.com</strong></a> or call <a href="tel:2162843615"><strong>(216) 284-3615</strong></a>.</p>
${STORE_NOTE}
</div>
</section>`;

/* ================= /store/if-something-happens-to-me ================= */

export const ORGANIZER_BODY_HTML = `${THEME_TOGGLE}
<section class="hero">
<div class="container">
<div class="hero-grid">
<div class="hero-copy">
<span class="badge">For your family · Reserve Investment Group</span>
<h1>Leave them a map, not a mystery.</h1>
<p class="lede">In most families, one person handles the money. They know the accounts, the policies, and who to call. If that person is suddenly out of the picture, everyone else starts digging. This organizer fixes that. Fill it in one page at a time, and your family gets one place to look when it matters most.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the Organizer</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education and organization only · Not a legal document · Secure checkout by Stripe</p>
</div>
<div class="product-media product-cover"><img src="/store/organizer-cover.jpg" alt="The If Something Happens to Me Family Emergency Organizer, a navy spiral-bound book with a gold house key design"></div>
</div>
</div>
</section>
<section style="padding-top: 0;">
<div class="container">
<div class="grid-2" style="align-items: start;">
<div>
<div class="section-header left" style="margin-bottom: var(--space-8);">
<span class="eyebrow">What is inside</span>
<h2>Seven sections, one calm place for all of it</h2>
</div>
<ul class="checklist">
<li>${CHECK} Accounts at a glance</li>
<li>${CHECK} Insurance policies</li>
<li>${CHECK} Key contacts</li>
<li>${CHECK} Bills and debts</li>
<li>${CHECK} Document finder</li>
<li>${CHECK} Digital life</li>
<li>${CHECK} Your wishes</li>
</ul>
<p style="margin-top: var(--space-8);"><strong>Who it is for:</strong> The person who handles the money, and the people who would be lost without them.</p>
<blockquote class="shelf-talker">One binder. Everything they would need to find.</blockquote>
</div>
<div class="product-media product-life"><img src="/store/organizer-lifestyle.jpg" alt="The Family Emergency Organizer open on a wooden table beside a cup of tea, glasses, and a gold pen"></div>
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
<div class="container" style="max-width: 1060px;">
<div class="section-header">
<span class="eyebrow">Choose your edition</span>
<h2>One book, three ways to own it</h2>
<p>Every edition is the same organizer inside. Pick the format that fits how your family works.</p>
</div>
<div class="buybox" role="radiogroup" aria-label="Choose your edition">
<label class="format-card">
<input type="radio" name="organizer-format" value="print">
<span class="format-head"><span class="format-dot"></span><span class="format-name">Print edition</span></span>
<span class="format-price">$39.95</span>
<p>The spiral-bound binder — lay-flat, made to be written in. Printed on demand and shipped to you.</p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerPrint}" data-checkout-slot="organizer-print">Get the binder</a>
<p class="hero-microcopy">Please allow 5 to 10 business days for printing and delivery.</p>
</label>
<label class="format-card">
<input type="radio" name="organizer-format" value="pdf">
<span class="format-head"><span class="format-dot"></span><span class="format-name">Fillable PDF edition</span></span>
<span class="format-price">$24</span>
<p>Type into it, print pages as you need them, start today.</p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerPdf}" data-checkout-slot="organizer-pdf">Get the PDF</a>
<p class="hero-microcopy">Delivered by email within one business day. What you type stays in your file. We never see it.</p>
</label>
<label class="format-card">
<input type="radio" name="organizer-format" value="bundle" checked>
<span class="format-head"><span class="format-dot"></span><span class="format-name">Print + PDF bundle</span></span>
<span class="format-price">$49</span>
<span class="format-save">$14.95 less than both separately</span>
<p>The binder for the shelf and the fillable PDF for the desk — the edition most families choose.</p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.organizerBundle}" data-checkout-slot="organizer-bundle">Get both</a>
<p class="hero-microcopy">PDF arrives by email within one business day; the print copy is printed on demand (5 to 10 business days).</p>
</label>
</div>
<p class="hero-microcopy" style="text-align: center; margin-top: var(--space-6);">This organizer is not a will or a legal document. It works alongside the ones you have. Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. We never see or store your full card number.</p>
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
<div class="container">
<div class="hero-grid">
<div class="hero-copy">
<span class="badge">For turning 65 · Reserve Investment Group</span>
<h1>Turning 65? Let us make Medicare make sense.</h1>
<p class="lede">Medicare arrives with a lot of letters, dates, and mail. This workbook slows it all down. You will learn how the parts fit together, which deadlines matter, and what questions to ask. Then you will work through your own situation, on paper, at your own pace. It teaches. It does not pick a plan for you. That choice stays yours.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the workbook — $16.99</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education only · No plan recommendations · Ohio-licensed agency #1293258</p>
</div>
<div class="product-media product-cover"><img src="/store/turning-65-cover.jpg" alt="Turning 65: The Medicare Decision Workbook, a cream book with large navy numerals"></div>
</div>
</div>
</section>
<section style="padding-top: 0;">
<div class="container">
<div class="grid-2" style="align-items: start;">
<div>
<div class="section-header left" style="margin-bottom: var(--space-8);">
<span class="eyebrow">What is inside</span>
<h2>Eleven chapters, one decision at a time</h2>
</div>
<ul class="checklist">
<li>${CHECK} Medicare in plain English (A/B/C/D)</li>
<li>${CHECK} Two paths side by side</li>
<li>${CHECK} Medigap basics</li>
<li>${CHECK} Dates that matter (IEP, penalties)</li>
<li>${CHECK} Still working at 65</li>
<li>${CHECK} Your worksheets</li>
<li>${CHECK} Your question list</li>
</ul>
<blockquote class="shelf-talker">Medicare, explained. The choice stays yours.</blockquote>
</div>
<div class="product-media product-life"><img src="/store/turning-65-lifestyle.jpg" alt="The Turning 65 workbook open to a worksheet page, a hand writing beside a tablet and a cup of coffee"></div>
</div>
</div>
</section>
<section id="buy" class="section-surface">
<div class="container" style="max-width: 760px; text-align: center;">
<span class="eyebrow">Digital workbook</span>
<h2 style="margin-block: var(--space-4) var(--space-6);">$16.99 — delivered by email</h2>
<div class="buybox-single">
<div class="format-card" style="cursor: default; text-align: left;">
<span class="format-name">Digital PDF edition</span>
<span class="format-price">$16.99</span>
<p>The full workbook, delivered to the email you use at checkout. Read it with a pencil. Almost every chapter ends in a worksheet built around your doctors, your prescriptions, and your dates.</p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.turning65Workbook}" data-checkout-slot="turning65-workbook">Get the workbook</a>
<p class="hero-microcopy">Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. If your workbook hasn't arrived within one business day, call (216) 284-3615.</p>
</div>
</div>
<p class="compliance-note" style="max-width: 640px; margin: var(--space-6) auto 0; text-align: center;">This workbook is for education only. It does not recommend, sell, or enroll you in any Medicare plan. For official information, visit Medicare.gov or call 1-800-MEDICARE. Not connected with or endorsed by the U.S. government or the federal Medicare program.</p>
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
<div class="container">
<div class="hero-grid">
<div class="hero-copy">
<span class="badge">For your business · Reserve Investment Group</span>
<h1>Your processing statement, finally in plain English.</h1>
<p class="lede">Card processing statements are long, crowded, and full of codes. It is easy to glance at the total and move on. This kit walks you through yours, line by line. You will learn what each fee is, who charges it, and how to work out what you pay in total. Then you will know exactly what to ask your processor.</p>
<div class="hero-actions">
<a class="btn btn-primary btn-lg" href="#buy">Get the kit — $24.99</a>
<a class="btn btn-ghost btn-lg" href="tel:2162843615">Call (216) 284-3615</a>
</div>
<p class="hero-microcopy">Education, not advice · Math, not promises · Bring your last three statements</p>
</div>
<div class="product-media product-cover"><img src="/store/merchant-kit-cover.jpg" alt="The Merchant Money Kit, a navy book with a gold card and receipt design"></div>
</div>
</div>
</section>
<section style="padding-top: 0;">
<div class="container">
<div class="grid-2" style="align-items: start;">
<div>
<div class="section-header left" style="margin-bottom: var(--space-8);">
<span class="eyebrow">What is inside</span>
<h2>Seven chapters, two worksheets, one real number</h2>
</div>
<ul class="checklist">
<li>${CHECK} Statement map</li>
<li>${CHECK} Fee glossary</li>
<li>${CHECK} Pricing models explained</li>
<li>${CHECK} Effective rate worksheet</li>
<li>${CHECK} Fees worth a closer look</li>
<li>${CHECK} Questions for your processor</li>
<li>${CHECK} Month-to-month tracker</li>
</ul>
<blockquote class="shelf-talker">Read the statement. Know your number.</blockquote>
</div>
<div class="product-media product-life"><img src="/store/merchant-kit-lifestyle.jpg" alt="The Merchant Money Kit open on a shop counter beside a card terminal, a hand writing on a worksheet"></div>
</div>
</div>
</section>
<section id="buy" class="section-surface">
<div class="container" style="max-width: 760px; text-align: center;">
<span class="eyebrow">Digital kit</span>
<h2 style="margin-block: var(--space-4) var(--space-6);">$24.99 — delivered by email</h2>
<div class="buybox-single">
<div class="format-card" style="cursor: default; text-align: left;">
<span class="format-name">Digital PDF edition</span>
<span class="format-price">$24.99</span>
<p>The full kit, delivered to the email you use at checkout: chapters, the Statement Decoder worksheet, and the twelve-month Effective Rate log. Work it with your last three statements and a pen.</p>
<a class="btn btn-primary btn-full" href="${CHECKOUT.merchantMoneyKit}" data-checkout-slot="merchant-money-kit">Get the kit</a>
<p class="hero-microcopy">Secure checkout is handled by Stripe — the payment step opens on Stripe's secure page, and you return here when you're done. If your kit hasn't arrived within one business day, call (216) 284-3615.</p>
</div>
</div>
<p class="compliance-note" style="max-width: 640px; margin: var(--space-6) auto 0; text-align: center;">The Merchant Money Kit is an educational guide. It helps you read and understand your statement. It does not promise savings, lower rates, or any particular result.</p>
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
