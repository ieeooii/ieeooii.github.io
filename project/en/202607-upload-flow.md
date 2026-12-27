---
thumbnail: /images/projects/202607-upload-flow.webp
gradient: linear-gradient(135deg, #e3f6f8, #bfe6ec)
---

# Shared Upload & Asset Creation Module - One Step-Based Flow for Every Entry Point

| Field | Details |
|-------|---------|
| Company | CLO Virtual Fashion |
| Category | SaaS |
| Service | CLO-SET |
| Tech Stack | React, TypeScript, TanStack Query v5, Jotai, Vitest, Ladle, MSW |
| Period | 2026.07 ~ 2026.08 |
| Team | 1 frontend engineer (sole designer and developer) |
| Service Link | [v2.clo-set.com](https://v2.clo-set.com) |

## Overview

I designed and built **one shared module** for every flow that uploads files and creates assets on CLO-SET's new platform.

- Whether users start from a folder, a season or a library, they go through the same step-based modal (file info → location → asset type → required info → upload).
- The upload itself then continues in the background, in an upload panel shared across the app.

The work started by moving upload components that were scattered across apps into the shared component package. I designed and implemented the whole module on my own.

- **Core flows**: the step-based modal, new and version uploads, blank asset creation and the material development request flow
- **Expansion**: support for the new platform's structure, list/tree views, a picker rewrite and integration with more apps

**Scope**

- File upload (single and multiple)
- Turntable image upload
- Blank asset creation
- Season upload
- Library upload
- New asset development requests
- Version upload
- Location picking when creating a board

## Background - Why One Module

Upload shows up on almost every screen, yet each app used to have its own upload UI.

- **Inconsistent behavior**: The same actions (choosing files, setting the asset type, entering metadata) behaved slightly differently from screen to screen.
- **Duplicated changes**: Every API or policy change had to be made in several places.
- **Hard-to-guarantee consistency**: Upload and metadata were saved in two separate requests, which made it hard to guarantee consistency between them.

On the new platform, required information varies by asset type, and more entry points were on the way. Instead of building upload again for each entry point, I decided we needed **one flow, with each entry point passing in only its own settings**.

## Architecture

```mermaid
flowchart LR
  subgraph Apps["Apps (entry points)"]
    F[Folder · Season]
    L[Library]
    V[Content viewer]
    W[Dedicated upload screen]
  end
  subgraph Module["Shared upload module"]
    FC["Flow components<br/>new · version · blank · turntable · request"]
    SE["Step navigation logic<br/>tracks progress only"]
    DF["Dynamic required-info form<br/>driven by server schema"]
  end
  Apps -- "target · allowed files · callbacks · locale" --> FC
  Apps -. "Provider: modal layout · error toast" .-> Module
  FC --> SE
  SE --> DF
  FC --> TP["App-wide upload panel"]
```

- **What an app passes in**: the upload target (folder, season or library), a preset asset type, the allowed file types, post-upload navigation and refresh callbacks, and the current locale
- **What comes in through a Provider**: app-specific features such as the modal layout and error toasts
- **Result**: The shared module knows nothing about any app's routing or global state. Around eight flows across three apps run on this structure.

## Key Features

### Step-based upload flow

After picking files, the user moves through file info → location (season or folder) → asset type → required info.

- Finished steps collapse into summary cards on the left, and **Edit** reopens any of them at any time.
- Locations can be browsed as a list or a tree.
- The asset type step warns that the type can't be changed once set.

<div class="img-row-3">

![File info and upload options](/images/projects/202607-upload-flow-folder-1.webp)
![Location - list view](/images/projects/202607-upload-flow-folder-2.webp)
![Choosing the asset type](/images/projects/202607-upload-flow-folder-4.webp)

</div>

<div class="img-row-2">

![Location - tree view](/images/projects/202607-upload-flow-folder-3.webp)
![Required info](/images/projects/202607-upload-flow-folder-5.webp)

</div>

### Background upload

Once the upload starts, the modal closes and the app-wide upload panel takes over.

- It shows progress, completion or failure for each file.
- Users can keep working while files upload.
- Clicking a finished row opens the uploaded asset.

<div class="img-row-2">

![Upload in progress](/images/projects/202607-upload-flow-folder-6-uploading.webp)
![Upload complete](/images/projects/202607-upload-flow-folder-6-complete.webp)

</div>

### Flows per entry point

The steps differ by entry point, but the screens and behavior stay the same.

- **Folder**: The upload menu offers file upload, turntable image upload and blank asset creation.
- **Season**: The location step becomes a folder picker.
- **Library**: Users enter the asset type and required info to **request development of a new asset**.

<div class="img-row-1">

![Upload menu in a folder](/images/projects/202607-upload-flow-folder-0-dropdown.webp)

</div>

<div class="img-row-2">

![Turntable image upload](/images/projects/202607-upload-flow-folder-7-turntable.webp)
![Blank asset - choosing a location](/images/projects/202607-upload-flow-folder-8-blank.webp)
![Upload from a season - choosing a folder](/images/projects/202607-upload-flow-season-1.webp)
![Library - requesting a new asset](/images/projects/202607-upload-flow-library-1-request.webp)

</div>

### Upload options

- Do not notify admins
- Auto-numbering (saved on the server)
- Use a 3D file's Custom View as the thumbnail (saved in the browser)

## Key Implementations

### Avoiding hasty abstractions (AHA)

- **Problem**: When building a shared module, it's tempting to cover every entry point with one component from day one. But building a large component that branches on option flags before you really know how the entry points differ means every new requirement adds another flag, and the branches end up tangled together.
- **Solve**: Following the AHA (Avoid Hasty Abstractions) principle, I only made code shared once the repetition had actually shown up across several flows.
  - **Made into shared hooks**: parts that proved identical in every flow, such as the file attachment, asset type and required-info steps
  - **Left in each flow**: parts that differ by entry point, such as the location step, stayed in each flow component (new, version, blank, turntable, request).
  - **When to abstract**: I accepted a little duplication and abstracted only when the same change kept being needed in several places.
- **Result**: A requirement specific to one flow meant changing only that flow, and conditional branches didn't pile up in the shared code. Adding a new flow was quick, since it could be modeled on an existing one.

### Step navigation that survives changing step layouts

- **Problem**: The number of steps isn't fixed.
  - Depending on the entry point, the location step is a folder picker, a season picker or absent.
  - Choosing a location or asset type can add or remove steps midway.
  - With a status flag per step, a layout change easily produces contradictions such as "already passed, but not complete".
- **Solve**: I reduced the state to two values: **how far the user has progressed** and **which step is being edited**.
  - Next, back and edit are pure functions, and each step's completion is the condition for moving on.
  - Whenever the layout changes, both values are recomputed against the new layout.
  - Input values live in the app; the step navigation logic only owns navigation.
  - Steps common to every flow (file attachment, asset type, required info) are built by a shared hook that produces both their values and their config, and each flow only decides where its own location step goes.
- **Result**: No layout change can produce an invalid step state. Because step navigation is built from pure functions, it was easy to unit test, and a new entry point only has to define its step order.

```mermaid
stateDiagram-v2
  state "File info" as FI
  state "Location" as LO
  state "Asset type" as AT
  state "Required info" as RI
  state "Upload" as UP
  [*] --> FI
  FI --> LO: Next (when complete)
  LO --> AT: Next (when complete)
  AT --> RI: Next (when complete)
  RI --> UP
  LO --> FI: Edit
  AT --> LO: Edit
  RI --> AT: Edit
  note right of LO
    Folder · season · none, per entry point
    Progress is recomputed when the layout changes
  end note
```

### Upload and metadata in one request, quota errors shown once

- **Problem**:
  - Upload and metadata used to be separate requests, which made it hard to guarantee consistency between them.
  - When uploading many files to a group that had hit its asset limit, every request would be rejected and the same notice could repeat once per file.
- **Solve**:
  - **One request**: Metadata now travels with the upload request, and an upload panel row becomes "complete" in **exactly one place: after the metadata is saved**.
  - **No pre-check**: I removed the pre-upload count check and let the server's rejection decide instead.
  - **First file first**: In exchange, **the first file is sent on its own**, with the rest following in parallel.
  - **Cancellation**: Cancelling the first file of a multi-file upload stops the rest, and a version upload cancelled during finalization doesn't auto-navigate.
  - **Row IDs**: Row IDs are UUIDs so rows created at the same instant never collide.
- **Result**: The file and its metadata are saved together in one request, so they stay consistent. When the limit is reached, it costs one request and one notice.

```mermaid
sequenceDiagram
  participant U as User
  participant M as Upload module
  participant S as Server
  participant P as Upload panel
  U->>M: Upload 3 files
  M->>P: Create 3 rows
  M->>S: File 1 (file + metadata)
  alt Asset limit reached
    S-->>M: Rejected
    M-->>U: One limit notice (others not sent)
  else Success
    S-->>M: Saved
    M->>P: File 1 complete
    par Send the rest in parallel
      M->>S: File 2
    and
      M->>S: File 3
    end
    S-->>M: Saved
    M->>P: Files 2 · 3 complete
  end
```

### Required-info forms rendered from the server schema

- **Problem**: Each asset type has its own required fields, and the server defines them. Hard-coding fields per screen means touching the frontend every time a type is added, and each screen ends up with its own idea of what "empty" means.
- **Solve**: A single **mapping table** links the server's required-attribute list to input fields by data type.
  - **Field mapping**: Reference and master data become single or multi selects; the rest become number, date, toggle or text fields, and unknown types fall back to text.
  - **Picker registration**: Entities that need a dedicated picker register one, and unregistered entities use a default select. Heavy pickers are lazy-loaded the first time they're needed.
  - **Empty-value check**: Empty values follow one rule (0 and false count as values).
  - **Input details**: Number fields block IME input while still accepting in-progress values such as `1.`, and names are prefilled per file.
- **Result**: Most new asset types and attributes work without frontend changes. Each file can have its own asset type and required info, and heavy pickers stay out of the initial bundle of other flows.

### One codebase for the existing version and the new platform

- **Problem**: During development, the existing version and the new platform ran side by side. Some steps and fields existed only on the new platform, but a separate module per version would have brought the duplication back.
- **Solve**: Steps and fields are switched on or off depending on the environment. Because the step navigation logic already tolerated layout changes, turning a step off was just another layout change.
- **Result**: One codebase supports both versions, and the upload flow didn't need a separate copy during the migration to the new platform.

### Isolating partial failures and managing server state

- **Solve**:
  - **Server state**: Handled with TanStack Query v5 (Suspense and infinite queries), with query keys managed in one place.
  - **Lookups**: Candidate asset types are looked up from the file name, and required attributes for each type are fetched in parallel. Refreshing lists after upload is left to the app.
  - **Season tags**: Attached asynchronously without blocking, so a failed tag doesn't fail the upload and the next file keeps going.
  - **Error boundaries**: Each section has its own error boundary, so a failure stays in that area and shows identifying information for the error.
  - **Loading**: Loading states use skeletons shaped like the real form.
- **Result**: A failure in one area doesn't break the whole modal, and users can see exactly what failed.

### Localization and testing

- **Solve**:
  - **Localization**: The module ships its own translation files (6 languages); apps pass in only the current locale.
  - **Unit tests**: The step navigation logic, field validation, form-data building and flow hooks are unit-tested with Vitest.
  - **Scenario checks**: Per-entry-point scenarios are verified screen by screen with Ladle stories and MSW-mocked APIs.
- **Result**: Around 100 test files (500+ test cases) and 50+ stories cover the flows, and scenarios can be reproduced without a backend.

## Retrospective

### How much should a shared module know?

The question I spent the most time on was **how much the shared module should know**. Merging the upload UIs was not the hard part; keeping the result free of any single app was. So I drew the line: the step navigation logic owns navigation, and the app owns values, routing and refreshes. Each app's integration code grew a little as a result, but it meant the entry points could grow to eight with almost no changes inside the module.

### Less state, more robust system

The step navigation logic showed that less state makes a more robust system. A status per step looked natural at first, but once steps could appear and disappear at runtime there was no way to rule out contradictory states. Keeping only progress and the step being edited, and computing everything else each time, meant later requirements such as layout changes and per-environment steps were all handled by the same rule.

### Removing failure points beats handling failures

On the upload side, cutting requests translated directly into a better experience. Dropping the pre-check and relying on the server's rejection, plus one small ordering change (send the first file alone), stopped the repeated notices. Folding metadata into the upload request came from the same idea: removing a point of failure did more than handling that failure well.

### How to extend it is part of the design

As the entry points kept growing, I learned that for a shared module, **how to extend it** matters as much as the code. Wherever the extension points were explicit (the shared step hooks, picker registration, the field mapping table), new flows stayed consistent. I think I could draw those extension points clearly only because I didn't abstract up front, and made things shared after the repetition had proven itself. If I did it again, I would write those extension rules down as docs and stories early, so that people other than me could add flows the same way.
