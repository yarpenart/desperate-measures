# Desperate Measures

Critical Role-inspired Desperate Measures module for Foundry VTT v14 Build 365 and D&amp;D5e 5.3.3.

## Version 0.4.27

Only the active GM saves the Bloodied flag when HP or combat changes. If no GM
is online, one authorized owner handles the update. Other players can still see
the status without trying to edit characters or Archon forms they do not own.

## Version 0.4.26

The HP display and Bloodied checks use the effective maximum HP, including
temporary changes to the maximum such as Vital Sacrifice.

## Version 0.4.25

The module manifest and JavaScript syntax have been verified for Foundry VTT
14 Build 365.

Module panels and dialogs now use a consistent dark background with high-contrast
light text, matching the visual language of Stat Shift regardless of the active
Foundry theme. Disabled Desperate Measure and spell-slot choices remain readable
through dedicated colors instead of reduced opacity.

The module automatically creates one player-visible Journal Entry with a single rules-reference page. The page follows the module language selected by the primary active GM and includes:

- the current Bloodied threshold, 0 HP, active-combat, long-rest reset and chat-report settings;
- the failed death-save cost and use sequence;
- all six Desperate Measures and their timing restrictions;
- roll history, maximum-damage timing, spell-slot recovery and manual-resolution notes.

The module flags the Journal and its page, preventing duplicates after a restart. Its managed page refreshes when relevant settings or the module language change.
