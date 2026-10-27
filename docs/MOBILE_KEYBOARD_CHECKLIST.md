# Chrome Guest mobile and keyboard test checklist

## Decision workflow — Chrome Guest at 375px — October 20, 2026

Use this section for the decision workflow. Record **Pass / Fail / Not tested** only after performing each exercise. Automated QA does not count as a manual pass. Previous sections and results below are retained.

Tester: __________ Date and timezone: __________ Chrome version: __________

Viewport: **375px × 812px** (actual height: __________). Browser zoom: **100%**.

Keep external fetching, AI, real email, payments, analytics, signup, indexing and publication disabled. Use only synthetic local reader accounts and data. Do not open external source links, change service settings or publish anything. Demo reader sign-in, local private saves and simulated reviews are allowed for this exercise; do not use subscription or admin forms.

### Set up

- [ ] Open Chrome's profile menu → **Guest**.
- [ ] Open [the local decision preview](http://127.0.0.1:3430/preview/decide). Confirm the **SYNTHETIC LOCAL PREVIEW** label.
- [ ] Press **⌘⌥I**, then **⌘⇧M**, and choose Responsive width **375**, height **812**. Setup may require the pointer; record that separately.
- [ ] Enable Chrome's “Press Tab to highlight each item on a webpage” setting if Tab skips links.
- [ ] Return focus to the webpage. From this point use **Tab / Shift+Tab**, **Enter**, **Space** and arrow keys. Use **⌘L** for local URLs. Native dropdowns may use **Space** or **Option+↓**, arrows and **Enter**.
- [ ] Locate the private demo account file already provided for this running fixture. Use its **readerPlus** account for private saves, not the editor account. Do not copy passwords, authenticator seeds, cookies or exported private brief contents into this checklist.

### Exercises

1. **Focus and layout.** Tab from the top; activate Skip to content. Check visible focus, readable labels, logical order, no keyboard traps and no whole-page horizontal overflow. Check Menu opens with Enter/Space and closes with Escape, returning focus to Menu. Return to the decision form.
2. **Define requirements.** Enter “Evaluate a coding workflow for small repository changes, tests and human review.” Set **3** team members, **managed** deployment, **Git** integration, a **75.50 USD** monthly budget, and leave data handling unknown for this demo. Confirm decimal budget entry is accepted. Do not enter confidential repository details.
3. **Compare tools.** Select **DEMO Terminal Workshop** and **DEMO Editor Workshop** with Space. Confirm two selections. An underlying model should be identified separately and unavailable as a packaged coding-tool choice. An insufficient shortlist should not permit brief generation.
4. **Known cost example.** Open each tool's cost-assumptions disclosure with Enter/Space. For **Subscriptions**, choose Yes, monthly quantity **3**, and fictional rate **20 USD** for Terminal Workshop / **30 USD** for Editor Workshop. Enter a note identifying the rates as fictional test assumptions. For this subscription-only exercise, explicitly choose Not applicable for all other categories: input/output tokens, cache reads/writes, tool calls, retrieval, storage, hosting, observability, human review and endpoint/platform fees. Excluded usage categories do not require a retry multiplier. No quote, purchase or actual expenditure is implied.
5. **Prepare and read.** Activate **Prepare decision brief**. Expect **60 USD/month** and **90 USD/month**, with the second estimate outside the 75.50 USD budget. Read requirements, source conditions/dates, evidence gaps, cost calculations and the proposed evaluation plan. Unknown data handling must remain unresolved; the plan must not claim an evaluation was performed. Tab to table regions and use Left/Right Arrow if their contents extend off screen.
6. **Edit invalidation.** Change the budget or another requirement. The generated brief and its save/export controls should disappear; a status message should request a newly prepared brief. Prepare again. During generation, editable form fieldsets should be disabled; controls should become available again afterward.
7. **Shortlist cleanup.** Deselect and reselect one tool. Its previous cost inputs should be discarded, while the other tool's inputs remain. Prepare a brief with the reselected tool's costs still unknown: its total should be **Unknown**, not zero, and no hidden-cost validation error should prevent generation. Restore the subscription-only inputs from step 4 and prepare again.
8. **Export and reopen.** Activate **Export private decision JSON**. Expand **Reopen an exported brief**, Tab to its file control, and select the downloaded file using the native keyboard-accessible file dialog. Expect the original requirements, estimates and evidence to return, with a message that current prices were not substituted. Record any pointer assistance or inaccessible native dialog behavior. Keep the exported file private.
9. **Sign in and save.** Open [Saved decisions](http://127.0.0.1:3430/decisions) and sign in with the fixture's readerPlus account. Guest mode starts without your other browser sessions. Return to the preview, reopen the exported brief and activate **Save to private reader project**. Expect a success message and a reachable saved project. Do not register a real account.
10. **Reopen the project.** Open the saved project through Saved decisions. Confirm the original task, requirements, 60/90 USD estimates and evidence remain. Refresh the page; the saved snapshot should persist. Use a distinctive synthetic task title if multiple test projects already exist; record only that title below.
11. **Simulate and triage.** Activate **Simulate a relevant change locally**. Expect **Needs review** and a review task. Enter “Synthetic change triaged; original pricing assumptions retained.” Choose **Triage for owner review** and activate **Record review**. Needs review should remain; the original brief and costs should not change.
12. **Complete review.** Enter “Synthetic review complete; no vendor facts were fetched or replaced.” Choose **Record owner review completed**, then Record review. If this project has no other unresolved tasks, Needs review should clear. Refresh and confirm the completed review and original snapshot persist. Review alone must not revise prices or publish anything.
13. **Explicit revision.** Expand **Explicitly revise or recalculate this decision**. Change an assumption, prepare a new brief and save it. Confirm a new revision appears and the earlier snapshot remains available under **Saved revision history**. Record the actual before/after revision numbers; do not assume them if reusing an existing project.
14. **Sign out.** Activate **Sign out of reader workspace**. Confirm you return to reader sign-in. Revisit the private project's URL; its private content must not be displayed while signed out. Avoid entering the private project URL in this checklist.

### Record results

If an exercise is skipped, leave it Not tested. Pointer assistance during an exercise must be recorded; do not mark a keyboard-only pass for that exercise. Setup assistance can be recorded separately. Record visual checks only when you have actually inspected the 375px layout.

| Exercise                                       | 375px layout | Keyboard / functional result | Notes / skipped steps / pointer assistance |
| ---------------------------------------------- | ------------ | ---------------------------- | ------------------------------------------ |
| 1. Focus, Menu and layout                      | Not tested   | Not tested                   | __________                                 |
| 2. Requirements and decimal budget             | Not tested   | Not tested                   | __________                                 |
| 3. Tool selection and model distinction        | Not tested   | Not tested                   | __________                                 |
| 4–5. Costs, evidence, plan and table scrolling | Not tested   | Not tested                   | __________                                 |
| 6. Editing clears the old prepared brief       | Not tested   | Not tested                   | __________                                 |
| 7. Shortlist cleanup and unknown costs         | Not tested   | Not tested                   | __________                                 |
| 8. Export and native-file reopening            | Not tested   | Not tested                   | __________                                 |
| 9. Synthetic reader sign-in and private save   | Not tested   | Not tested                   | __________                                 |
| 10. Reopen and refresh saved project           | Not tested   | Not tested                   | __________                                 |
| 11. Simulation and triage                      | Not tested   | Not tested                   | __________                                 |
| 12. Completed review and unchanged snapshot    | Not tested   | Not tested                   | __________                                 |
| 13. Explicit revision and preserved history    | Not tested   | Not tested                   | __________                                 |
| 14. Sign-out and private access refusal        | Not tested   | Not tested                   | __________                                 |

Synthetic project title: __________ Previous revision: __________ New revision: __________

Setup pointer assistance: __________

Failure details: exercise __________ · expected __________ · actual __________ · steps to reproduce __________

Overall result: **Not tested**

Outstanding issues / skipped checks: __________

This is local manual acceptance only. It does not authorize external services, signup, collection, deployment, indexing or publication.

## Decision-platform acceptance additions

All results: **Not tested**. Use the isolated platform preview at http://127.0.0.1:3430; use only synthetic accounts from its private local access file.

| Area                     | 375px layout | Keyboard   | Expected behavior / notes                                                                            |
| ------------------------ | ------------ | ---------- | ---------------------------------------------------------------------------------------------------- |
| Header/Menu              | Not tested   | Not tested | Updates, Tools & Models, Compare, Learn, Research; Search and Saved decisions discoverable           |
| /preview/decide          | Not tested   | Not tested | Clear labels, 2–3 shortlist, visible focus, accessible validation and status, readable table regions |
| Cost assumptions         | Not tested   | Not tested | Native details/inputs; blank stays unknown; horizontal table scroll does not move the whole page     |
| Brief export/reopen      | Not tested   | Not tested | Download private JSON; select file; original assumptions retained; tampered file rejected            |
| /decisions               | Not tested   | Not tested | Separate reader login/sign-out; no editor credentials used; free plan persistence refused            |
| Saved revision/review    | Not tested   | Not tested | Synthetic change marks Needs review; explicit triage/recalculation preserves old revision            |
| Learn/Research           | Not tested   | Not tested | Public hubs distinct from local learning drafts; no fake publication/measurement claims              |
| Admin commercial/signals | Not tested   | Not tested | Native forms/JSON review usable; status errors readable; no publish/payment action                   |

Repeat at desktop width. Note any pointer assistance, focus loss, overflow or confusing language; record actual results only. Do not enable fetching, AI, signup, email, payments, analytics, indexing or publication to complete this checklist.

Record your manual results for the local public reader experience. Use **Pass / Fail / Not tested**. All results start as **Not tested**; prior HTTP and source checks do not count as manual passes.

Tester: __________ Date: __________ Chrome version: __________

## Setup

- [ ] Open Chrome profile menu → Guest.
- [ ] Open [the local homepage](http://127.0.0.1:3000/).
- [ ] Open DevTools with ⌘⌥I, then device toolbar with ⌘⇧M. Choose Responsive.
- [ ] Check widths **320px, 375px and 768px** at 100% zoom. Record viewport height: __________.
- [ ] Check **200% browser zoom** separately and record the window/viewport size: __________.
- [ ] For keyboard checks, put focus back in the webpage. Use Tab, Shift-Tab, Enter and arrow keys. If Chrome skips links, enable its “Press Tab to highlight each item on a webpage” setting, then repeat.

Follow only local links. Skip vendor/official-source links and do not submit subscription or admin forms. External fetching, AI and real email must stay disabled. Do not publish anything or enable indexing or collection.

## Page results

Use each page's row at every width. In the keyboard column, record the width used and Pass / Fail / Not tested.

| Page and exercise                                                                                                                        | 320px      | 375px      | 768px      | 200% zoom  | Keyboard result |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------- | ---------- | ---------- | --------------- |
| [Latest](http://127.0.0.1:3000/releases): filter, apply, open a development, go back and clear. Read dates and demo labels.              | Not tested | Not tested | Not tested | Not tested | Not tested      |
| [Tools](http://127.0.0.1:3000/products): filter, open a profile, find limitations and follow its local pricing link.                     | Not tested | Not tested | Not tested | Not tested | Not tested      |
| [Compare](http://127.0.0.1:3000/compare): select up to three profiles, read stacked mobile cards and test remove/reset/help.             | Not tested | Not tested | Not tested | Not tested | Not tested      |
| [Pricing](http://127.0.0.1:3000/pricing): open demo history; read plan, amount, currency, unit, date and review state; scroll the table. | Not tested | Not tested | Not tested | Not tested | Not tested      |
| [Topics](http://127.0.0.1:3000/topics): open AI Coding Tools, follow a development/tool/guide, go back and check an empty topic.         | Not tested | Not tested | Not tested | Not tested | Not tested      |

## Navigation search Learn and Compare at 375px

Use this section for the updated reader journeys. Keep the earlier page results for broader 320px, 768px and zoom checks. Change each result only after performing that manual test.

Tester: __________ Date and timezone: __________ Chrome version: __________

Viewport: **375px × 812px** (actual height: __________). Zoom: **100%**.

### Prepare Chrome Guest

- [ ] Open Chrome's profile menu and choose **Guest**.
- [ ] Open [the local homepage](http://127.0.0.1:3000/).
- [ ] Press **⌘⌥I**, then **⌘⇧M**. Set Responsive width to **375** and height to **812**. Setup may require the pointer.
- [ ] Return focus to the webpage once, then use only the keyboard for the exercises below.
- [ ] If Tab skips links, enable Chrome's “Press Tab to highlight each item on a webpage” setting before testing.

For native dropdowns, try **Space** or **Option+↓**, then arrow keys and **Enter**. Use **Tab**, **Shift+Tab**, **Enter**, **Space** and arrow keys throughout. Use **⌘L** to enter a local URL when needed. Do not count pointer-assisted completion as a keyboard pass; record it in notes.

### Homepage visual review

1. Open the local homepage at 375 × 812 and 100% zoom. Keep the required fictional-data notice visible.
2. Check **Understand AI. Choose with clarity.**, its short explanation and the intended audience line. Under **What would you like to do?**, expect four actions in two columns: **Find a tool**, **Explore alternatives**, **Explore developments** and **Understand a concept**. The first action should have the strongest emphasis. The concept action must identify local drafts. Outside the safe Learn preview, expect **Plan your evaluation** instead.
3. Confirm Search is available in the header rather than a large form on the homepage. The second set of decision cards should be gone.
4. Check the short **What to expect** strip, then **Latest developments**, **Tools to evaluate** and **Practical guides**. The first development has larger headline type. At 375px, stories and the tools/guides sections stack vertically; at wider desktop sizes, the opening and reading sections use columns. Dates and fictional-data labels must remain readable. All local destinations must remain reachable.
5. Tab through the four action cards and section links; check visible focus, meaningful link labels and no clipped text or page-wide horizontal scrolling at 320px, 375px and 200% zoom. Record whether spacing and hierarchy make the purpose and next step clear. Do not infer a visual or keyboard pass from source/HTTP checks.

Source follow-up: homepage headings now allow emergency wrapping for long text and enlarged fonts; action titles can shrink/wrap while arrows retain their own space. Story-title links have a 44px CSS minimum height and topic links a 24px CSS minimum. These are source changes, not measured browser results. Include enlarged text, wrapped action labels, visible focus and all four action destinations in the manual check.

Homepage visual result: **Not tested**

Notes: __________

### Navigation

1. Press Tab on the homepage. Confirm **Skip to content** appears, then press Enter and check that focus moves into the main content.
2. Reload and Tab through the compact mobile header: **brand/home → Search → Menu** after the skip link. The tagline and full destination list are collapsed at 375px.
3. Focus **Menu** and press Enter or Space. Expect the five primary destinations in a two-column list: **Latest → Models & Tools → Compare → Pricing → Learn**, with **Topics** below. Check visible focus and the current destination.
4. While focused on a destination, press **Escape**. The panel should close and focus return to **Menu**. Reopen it, then use Tab and Shift+Tab to move in both directions without a trap.
5. Activate a destination with Enter. Confirm the correct page opens and the mobile panel closes. Search remains directly available beside Menu.
6. Check that the header fits 375px without clipped branding, overlapping controls or whole-page horizontal overflow. Confirm menu controls are comfortably sized. Desktop navigation should remain visible at wider widths.

### Models and Tools visual review

1. Open [Models & Tools](http://127.0.0.1:3000/products) at 375 × 812 and 100% zoom. Check the short introduction and the visible note that reviewed standalone model versions are not yet available.
2. Enter **terminal**, choose **AI Coding Tools** and **Anthropic**, and activate **Apply filters**. Expect Claude Code, a matching count and URL, and **Clear filter**. Topic and provider controls should share one row without overlapping.
3. Clear the filters. Try **GitHub** alone; expect GitHub Copilot. Try **zzzznomatch** for a useful empty state and a reachable way to clear or show all profiles.
4. Scan provider/topic, profile name, suitable workflow, recorded date and any fictional-demo label. Check that previews feel compact and readable.
5. Expand **Capabilities and limitations** to read full capabilities, limitations and pricing basis. Collapse it again.
6. Activate **Compare** for Claude Code. Expect Claude Code retained as the first profile, a blank second selection and a prompt to choose the second profile. Choose GitHub Copilot and submit to see the comparison.
7. Use **View profile** and **Pricing evidence** to reach the dedicated details. Expand the directory's **Coverage and evidence** section if needed; learning links there are local drafts.
8. When testing the keyboard, use Tab/Shift+Tab, native select arrows, Enter and Space, and check visible focus and no traps. Confirm no whole-page horizontal overflow. Do not count pointer-assisted completion as a keyboard pass.

Models & Tools layout result: **Not tested**

Models & Tools keyboard result: **Not tested**

Notes: __________

### Search

1. Open [Search](http://127.0.0.1:3000/search). Enter **coding**, choose a result type and activate Search using the keyboard.
2. Select **Local learning drafts only**, enter **MCP** and submit. Confirm a labeled glossary result opens the canonical concept.
3. Search with **Glossary** selected, then change the scope to **Published reading only** and submit. Expect an honest empty result with Glossary still selected; no learning draft should appear.
4. Activate **Reset search**. Confirm the query clears and controls agree with the URL. Check Back/Forward as well.
5. Search **zzzznomatch**. Confirm useful empty-state guidance and a reachable reset link.

### Learn paths

1. Open [Learning Paths](http://127.0.0.1:3000/learn/paths).
2. Tab to **Build and evaluate an agent**, open it, then open the first step. Expect **Step 1 of 3**.
3. Use **Next step** and **Previous step**. Confirm the step and destination agree and that there is a route back to the path.
4. Follow a glossary link and expand an entry using Enter or Space.
5. Check that all controls are reachable, text fits the viewport, the draft notice is clear and focus never becomes trapped. Step numbers indicate reading order; completion is not stored.

### Comparison dropdowns

1. Open [Compare](http://127.0.0.1:3000/compare). Keep **All providers** selected.
2. Choose **Claude Code** and **GitHub Copilot** in the first and second profile controls; activate **Compare selected profiles**.
3. Reverse the selections, submit and confirm that the card order reverses and the URL retains the selections.
4. Select the same profile twice. Expect an explanatory message instead of duplicate comparison cards.
5. Apply the **Anthropic** provider filter. With one available profile, expect a single card and a prompt for another compatible profile. Reset to All providers.
6. Tab through card detail/evidence/remove links and the expandable terminology help. Use Enter/Space to open help. At 375px cards must stack without whole-page horizontal scrolling; each card must use the same section order.

Public options currently refer to available reviewed profiles; standalone real model records have not been released by this work. Use the isolated port-3420 preview for synthetic model and three-card coverage. No model scores should be inferred.

### Record the 375px results

Use **Pass / Fail / Not tested** and record the keyboard-only result separately from visual layout.

| Exercise                                                      | Layout at 375px | Keyboard only | Notes or issue reference |
| ------------------------------------------------------------- | --------------- | ------------- | ------------------------ |
| Homepage starting actions and compact lists                   | Not tested      | Not tested    | __________               |
| Mobile Menu, Search, skip link and current destination        | Not tested      | Not tested    | __________               |
| Models & Tools filters, compact profiles and comparison links | Not tested      | Not tested    | __________               |
| Search fields, result types and ordinary results              | Not tested      | Not tested    | __________               |
| MCP draft search and switch back to published reading         | Not tested      | Not tested    | __________               |
| Search reset, Back/Forward and empty results                  | Not tested      | Not tested    | __________               |
| Learn path selection and Previous/Next steps                  | Not tested      | Not tested    | __________               |
| Glossary expansion and related links                          | Not tested      | Not tested    | __________               |
| Compare dropdowns and reversed selections                     | Not tested      | Not tested    | __________               |
| Duplicate profile and single-profile provider states          | Not tested      | Not tested    | __________               |
| Comparison cards, removal and disclosure-help focus           | Not tested      | Not tested    | __________               |
| Reload in Guest mode without a hydration warning              | Not tested      | Not tested    | __________               |

375px overall result: **Not tested**

Outstanding or pointer-assisted steps: __________

## Shared checks

Check an item only after testing it. Record any width-specific failure below.

- [ ] Skip to content becomes visible and moves focus into main content when activated.
- [ ] The five primary destinations (Latest, Models & Tools, Compare, Pricing, Learn in local preview) and secondary Search/Topics links remain available and show the correct current destination.
- [ ] Focus is visible and follows a sensible order, including backwards with Shift-Tab.
- [ ] No keyboard traps; table regions can be entered and exited.
- [ ] Filters match the URL and reset correctly when cleared or navigating back.
- [ ] No clipped text, overlapping controls or obscured focus outlines.
- [ ] Only wide tables scroll sideways—not the whole page.
- [ ] Text and controls remain usable at 200% zoom.
- [ ] Fictional examples, evidence dates and price states remain distinguishable.
- [ ] No hydration warning appears after reload in Guest mode.

## Issues and retests

Copy this entry for each issue. Leave results pending until you actually retest.

- **Page or local URL:** __________
- **Width, height and zoom:** __________
- **Key or action:** __________
- **Expected:** __________
- **Actual:** __________
- **Screenshot filename, if captured:** __________
- **Retest date and result:** Not tested

## Overall result

**Not tested / Pass / Fail:** Not tested

Outstanding issues or skipped checks: __________

These results describe local manual acceptance only. They do not authorize external services, spending, deployment, real email, indexing or publication.

## Data comparison cards acceptance — October 19, 2026

Use the isolated [synthetic preview](http://127.0.0.1:3420/data-preview) for model/tool and three-card coverage. Every result below remains Not tested until a person performs it. Do not follow external source links or approve/release records during this layout check.

| Exercise                                                                       | Desktop    | 375px      | Keyboard   | Notes      |
| ------------------------------------------------------------------------------ | ---------- | ---------- | ---------- | ---------- |
| Compare two models; inspect matching row boundaries with long wrapped values   | Not tested | Not tested | Not tested | __________ |
| Explicitly compare three records across types; read the cross-type explanation | Not tested | Not tested | Not tested | __________ |
| Remove to two, one and zero; reset; refresh and use browser Back               | Not tested | Not tested | Not tested | __________ |
| Open terminology help using keyboard and touch; check focus visibility         | Not tested | Not tested | Not tested | __________ |
| Read unknown versus zero pricing, units, conditions and dates                  | Not tested | Not tested | Not tested | __________ |
| Read evidence/history and literal safety sample; confirm no score is invented  | Not tested | Not tested | Not tested | __________ |
| Check stacked mobile cards and no whole-page horizontal overflow at 200% zoom  | Not tested | Not tested | Not tested | __________ |

## Authenticated offline editorial preview — Not tested

Use the existing local editor MFA account at /admin, then /admin/offline and /admin/preview/home. At 375px and using the keyboard, check private section navigation, search filters, two/three profile selectors, horizontal comparison scrolling, readable evidence/gaps, related internal links and review rationale controls. Confirm signed-out preview asks for sign-in and the same draft /library URL remains unavailable publicly. Do not approve claims, change permission, apply a bundle or publish during a visual-only check.

| Area                                     | Layout     | Keyboard   | Notes |
| ---------------------------------------- | ---------- | ---------- | ----- |
| Import ledger and diff                   | Not tested | Not tested |       |
| Genuine draft reading and evidence       | Not tested | Not tested |       |
| Comparison selectors/table               | Not tested | Not tested |       |
| Learn and related reading                | Not tested | Not tested |       |
| Search and pagination                    | Not tested | Not tested |       |
| Review rationale and sign-out protection | Not tested | Not tested |       |
