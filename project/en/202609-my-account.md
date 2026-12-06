---
thumbnail: /images/projects/202609-my-account.webp
gradient: linear-gradient(135deg, #e0f4f7, #b3e3ea)
---

# My Account Page — Moved to and Rebuilt in the Unified Sign-In Area

| Field | Details |
|-------|---------|
| Company | CLO Virtual Fashion |
| Category | SaaS |
| Service | CLO-SET |
| Tech Stack | Next.js (App Router), React 19, TypeScript, TanStack Query v5, Emotion, Jest, React Testing Library |
| Period | 2026.09 |
| Team | Frontend 1, Product Designer 1, Backend 1, DevOps 1, QA 1 (frontend; led planning and screen design) |
| Service Link | [style.clo-set.com/account/myaccount](https://style.clo-set.com/account/myaccount) |

## Overview

I moved the account settings page out of the legacy service and rebuilt it in the unified sign-in area. The page has an **Account** tab for profile, sign-in details and language, and a **service settings** tab for in-service permissions, notifications and the newsletter. Starting from only minimal requirements and a basic design guide, this was **the first project where I worked like a Product Engineer — taking it from planning to design to development myself**. I owned the frontend end to end — design, implementation, tests and review follow-ups — and also extended the shared design system with a new tab style and icons. A Next.js 15 → 16 upgrade and a new permission model for the new platform landed mid-project, and both were handled within this scope.

**Scope**: Profile thumbnail / Display name / Password / Email change / Language / Account deletion / Per-group and per-folder permissions / Email notifications / Newsletter consent / Personal API keys

## Background — Why Move It to the Unified Sign-In Area

Account settings used to live inside the legacy service. When the new platform project started, the service was split onto a **separate subdomain**, and the same users began working across both the legacy service and the new platform. Account data (name, password, email, language, deletion), however, is managed by the unified sign-in shared across products, on top of **a single account system**.

Keeping account settings inside each service would mean rebuilding the same features per service and scattering the entry points that modify account data. So I concluded that account settings belong not to any one service but to **the unified sign-in area that owns the account**. Every service now routes to the same settings page, and only service-specific settings (permissions, notifications, etc.) are attached as separate tabs.

## Working Like a PE — Planning → Design → Development

There was no detailed spec or finished mockup — only minimal requirements and a design guide. So before drawing any screens, I first decided **what goes where**, capturing each step as a shared artifact before moving on.

```mermaid
flowchart LR
  A["① Map existing scenarios<br/>data flow · diagrams · wireframes"] --> B["② Design the information architecture<br/>menu structure · entry points · dependencies"]
  B --> C["③ Design review<br/>agree on entry points"]
  C --> D["④ Build the current structure"]
```

1. **Map existing scenarios**: Gathered the legacy account settings scenarios into one artifact and visualized "who enters from where and changes what data" with data flow diagrams, diagrams and wireframes.
2. **Design the information architecture**: Built a separate artifact on top of those scenarios, splitting features into "settings about the account itself" and "settings that depend on a service", and designing the menu structure and entry points. Read, update and failure states per item — plus confirmation steps for irreversible actions like account deletion — were defined here too.
3. **Design**: Built a left-navigation + right-content layout on design system tokens and existing components, contributing the missing tab style and icons back to the shared design system. States that mockups often skip — loading skeletons, empty states, error toasts — were defined as screens as well.
4. **Development**: Carried those states directly into the code structure (container/view split, pure functions, per-tab skeletons) so the edge cases defined during planning are verified by tests.

### Final Information Architecture

```mermaid
flowchart TB
  L1[Legacy service] --> S
  L2[New platform] --> S
  S["Account settings (unified sign-in area)"] --> AC["Account<br/>settings about the account"]
  S --> SV["Service settings<br/>service-dependent features"]
  AC --> A1[Profile thumbnail]
  AC --> A2[Display name · Password · Email]
  AC --> A3[Language]
  AC --> A4[Account deletion]
  SV --> B1[Permission]
  SV --> B2[Notification]
  SV --> B3[Newsletter]
```

## Key Features

- **Account**: Profile thumbnail upload/removal, display name / password / email change (with an email verification step), switching between 5 languages, account deletion confirmation modal
- **Permission**: Group cards (plan display, upgrade request), per-group and per-folder permission table, expand/collapse
- **Notification**: Per-item email notification toggles, comment notification scope (all / mentions only)
- **Newsletter**: Marketing consent toggle with the opt-out date formatted in the user's language

<div class="img-row-2">

![Account tab — language](/images/projects/202609-my-account-language.webp)
![Account deletion confirmation](/images/projects/202609-my-account-delete.webp)
![Permissions](/images/projects/202609-my-account-permission.webp)
![Notification settings](/images/projects/202609-my-account-notification.webp)

</div>

<div class="img-row-3">

![Change display name](/images/projects/202609-my-account-name.webp)
![Set password](/images/projects/202609-my-account-password.webp)
![Change email](/images/projects/202609-my-account-email.webp)

</div>

## Data Flow

```mermaid
flowchart LR
  U[User] --> UI["Account settings screen<br/>tab state = URL query"]
  UI <--> QC["Query cache<br/>in the shared layout"]
  QC <--> PX[Proxy layer]
  PX --> G[General customer environment]
  PX --> E[Business customer environment]
```

Screens handle server state only through the query cache, which lives in the shared layout and survives tab switches. Requests pass through the proxy layer to the right customer environment, so screen code never needs to know which environment it is in.

## Key Implementations

### Proxy-Layer Routing for Separated Customer Environments

- **Problem**: The service runs separate environments for general and business customers. Account settings, however, are served from a single place in the unified sign-in area, so the same screen had to route requests according to the user's environment. A wrong route would mean failing to load data or save settings.
- **Solve**: Designed environment routing to live in the **proxy layer** rather than in screen code. Depending on the deployment environment, the proxy layer decides where requests go, while the frontend makes requests the same way without needing to know the environment. Routing rules were defined together with DevOps, and the request flow was verified in both environments.
- **Result**: One codebase serves both customer environments, and because environment decisions aren't scattered across screens, new features can be added without worrying about the branch.

### Query-Parameter Tabs That Keep the Layout and Cache

- **Problem**: Splitting each settings tab into its own route remounts the layout and refetches server data on every tab switch. Keeping tab state only inside a component, on the other hand, breaks bookmarking, sharing and the back button.
- **Solve**: Represented the active tab as a URL query parameter and placed the query cache provider in the shared layout so the cache survives tab switches. The parameter is parsed defensively and falls back to the default tab for unknown values. The first version used Parallel Routes (slots), but as the number of tabs and conditional visibility (tabs shown only with the right permission) grew, I refactored it into a simpler structure where a container selects the tab.
- **Result**: Switching tabs no longer refetches data, and because the tab lives in the URL, bookmarks, sharing and back navigation all just work.

### Optimistic Updates That Stay Correct Under Concurrent Toggles

- **Problem**: Notification settings save on every checkbox change, so waiting for the response felt sluggish. A naive optimistic update, however, **rolled back the whole cache snapshot** when one of several rapid toggles failed — reverting items that had actually succeeded.
- **Solve**: In TanStack Query's `onMutate`, cancel in-flight queries and update the cache first; on failure, restore **only the failed item** and show an error toast. Narrowing the rollback unit to a single item keeps concurrent requests from overwriting each other.
- **Result**: Toggles apply instantly, and a partial failure among concurrent requests leaves every other item's state intact.

```mermaid
sequenceDiagram
  participant U as User
  participant C as Query cache
  participant S as Server
  U->>C: Toggle A and B
  C->>C: Cancel in-flight reads · update cache
  C->>S: Save A
  C->>S: Save B
  S-->>C: A succeeds
  S-->>C: B fails
  C->>C: Restore only B
  C-->>U: Error toast (A stays)
```

### Per-Tab Skeletons That Match the Real Layout

- **Problem**: After code-splitting heavy panels with dynamic import, users saw a blank area while code and data loaded, followed by a layout jump once content arrived.
- **Solve**: Paired Suspense queries with per-tab skeletons sized and positioned exactly like the real screens, picking the skeleton that matches the current tab.
- **Result**: No more blank screens during loading, and less layout shift (CLS) when content swaps in.

### Container/View Split and a Pure-Function Testing Strategy

- **Problem**: Each panel — profile, permissions, notifications — mixed data shaping, file validation and edge-case branching, which made in-component logic hard to test.
- **Solve**: Split logic into containers and presentation into views, and extracted data selectors, parameter parsing and thumbnail file validation into pure functions with unit tests. Server responses are shaped with `select` so each screen receives only what it needs. For thumbnails, any in-progress operation blocks others so upload and removal can never overlap.
- **Result**: 30+ test files cover the core logic, and the upload/removal race condition is eliminated.

### Extending for a New Permission Model and a Framework Upgrade

- **Problem**: Mid-project, the new platform introduced a new group structure and new permission values, while a major framework upgrade (Next.js 15 → 16, React 19) landed at the same time.
- **Solve**: Managed permission values through a mapping table and rendered unknown values as a placeholder so the screen never breaks. Moved notification settings along with a backend overhaul and added a new notification group along the way. Migrated code to changed framework APIs such as async searchParams.
- **Result**: The screen stayed stable while the permission model was changing, and every feature kept working after the upgrade.

### i18n and Accessibility Fundamentals

- **Solve**: Managed every string — including interpolated ones — as dictionary keys, and formatted dates in the user's language. Applied localized `aria-label`s to icon-only buttons, `aria-current` to the active tab, `aria-expanded`/`aria-controls` to expandable cards, and `aria-hidden` to decorative icons.
- **Result**: A consistent experience across 5 languages, with tab and card state available to screen readers.

## Retrospective / Lessons Learned

This was my first project where planning and design didn't arrive finished. Unlike implementing a given mockup, I had to define which states were needed first, and those decisions became the code structure directly. Driving the work myself from planning through development meant little was lost between decision and implementation — and it also made clear that any state I didn't define, no one else would define for me.

The first question was "where should this page live?" With services splitting across subdomains, keeping account settings in each service is convenient at first, but it leaves a single account system being modified from many entry points. Moving the page to the unified sign-in area that owns the account, and attaching only service-specific settings as tabs, made the extension points obvious when the new permission model and notification group arrived later.

In implementation, the hard part was less any single feature and more **the moments when state diverges** — concurrent toggles, overlapping uploads and removals, new permission values that reach the backend before the frontend. None of these show up when you handle one action at a time. Narrowing rollbacks to single items, blocking in-progress operations and rendering unknown values as placeholders reminded me that edge cases deserve the same design attention as the happy path. Starting with Parallel Routes and coming back to a simple container structure also stuck with me: choosing structure based on how requirements are likely to grow turned out simpler than reaching for framework features first.

### The Trade-off Between Entry Points and Feature Dependencies

Permission and Notification depend on the service, so I wanted to **move only Account into the unified sign-in area** and leave service-dependent settings in each service. Ownership would be clear, and the unified sign-in area wouldn't be tied to any one service. The design review, however, raised that **splitting settings across two entry points could confuse users about where to change what**. We put the user's perspective first and agreed on the current structure: one settings screen, split by tabs.

If I did it again, I would take an IA approach that **attaches entry points to the user's context**: the profile popover in the shared service layout leads to Account settings, and the notification popover leads to Notification settings. That keeps ownership separate (unified sign-in vs. service) while letting users jump into settings from wherever they already are — getting both dependency separation and convenience.

```mermaid
flowchart LR
  L[Shared service layout] --> PP[Profile popover]
  L --> NP[Notification popover]
  PP --> AC["Account settings<br/>owned by unified sign-in"]
  NP --> NS["Notification settings<br/>owned by the service"]
```
