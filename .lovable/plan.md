

## Data Strategy — Saved for Future Reference

I've reviewed and absorbed the full **Part 2 — Data Strategy** document. No code changes needed now. Here's a condensed summary of what I'll reference when we're ready to implement:

### Three-Tier Rollout
1. **Before Launch (Free):** Plausible Analytics (traffic), Mixpanel (product events), Stripe dashboard (revenue)
2. **At 50 Players (Free):** Microsoft Clarity (session recordings, heatmaps)
3. **At 500 Players (~$100/mo):** Customer.io/Brevo (behavioral email automation), simple data warehouse queries in the existing backend

### Key Event Schema to Implement Later
14 core events across gameplay, adoption, sharing, email capture, and subscription lifecycle — each with specific properties like `trigger_type`, `session_number`, and `player_tier`.

### Derived Player Scores to Build
- **Content exhaustion score** — % of catalog played, triggers new content surfacing
- **Churn risk score** — recency + frequency + interaction rate, triggers win-back sequences
- **Upgrade propensity score** — engagement depth + tier + time as free, targets upgrade prompts

### Weekly Ritual (7 Questions)
Acquisition (2), Engagement (2), Revenue (2), Health (1) — 30 minutes every Monday.

### Privacy (PIPEDA)
- Plausible over GA4 (no cookies, no consent banner needed)
- One-click data deletion in account settings
- Explicit email opt-in required

I'll reference this when we're ready to wire up event tracking or build the player profile schema.

