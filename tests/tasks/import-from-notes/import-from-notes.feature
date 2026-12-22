Feature: Import from notes
  As the owner of the task notes
  I want them copied into the app once
  So that the app starts with my real work

  Background:
    Given a note file "04_Home_Maintenance.md" containing
      """
      ## Quick Fixes
      - [ ] **Fix the gate:** Replace the latch.
        - [ ] Watch a repair video.
        - [ ] Buy the latch.
      - [ ] **Read the guide:** https://example.com/guide
      - [x] **Old job:** Already finished.
      """

  Scenario: Open items arrive in the backlog
    When the folder is imported
    Then the backlog shows "Fix the gate" and "Read the guide" in category "Home Maintenance"
    And "Old job" is not there
    And nothing is picked up

  Scenario: Sub-items become steps with no order
    When the folder is imported
    Then "Fix the gate" has the steps "Watch a repair video" and "Buy the latch"
    And both steps are next

  Scenario: Notes and links are kept
    When the folder is imported
    Then "Read the guide" holds the link "https://example.com/guide"
    And "Fix the gate" holds the note "Replace the latch." under section "Quick Fixes"

  Scenario: Importing twice adds nothing
    Given the folder was imported
    When it is imported again
    Then the backlog still has 2 tasks

  Scenario: A wrong folder changes nothing
    When a folder that does not exist is imported
    Then the import reports the folder was not found
    And the backlog is unchanged

  Scenario: The notes are never changed
    When the folder is imported
    Then every note file is exactly as before
