Feature: A focus session for the whole dashboard
  As a person working through several dashboard tasks in one session
  I want to clear what the timer is working on and have my ticks recorded
  So that the focus log shows what I finished and when

  Scenario: Clear what the timer is working on
    Given the timer says "Working on: Anki"
    When the working on is cleared
    Then the timer says "Working on: Dashboard"
    And start can be pressed

  Scenario: Dashboard stays until something else is picked
    Given the working on was cleared and a task is starred
    When a session ends
    Then the timer still says "Working on: Dashboard"

  Scenario: Ticked steps and quick wins are logged with their times
    Given a 90 minute dashboard session started at 15:30
    And "Fix login" is ticked at 15:52 and "Buy milk" at 16:20
    When the session ends
    Then the log has one "Dashboard" line
    And it ends with "done: 15:52 Fix login; 16:20 Buy milk"

  Scenario: Only ticks made during the session count
    Given "Old step" was ticked before the session started
    And "Draft" is ticked during the session and then unticked
    When the session ends
    Then the log line lists no done items

  Scenario: Routine ticks are left out
    Given a dashboard session is running
    When the routine step "Anki" is ticked
    Then the log line does not list "Anki"

  Scenario: A session ended early still lists what was ticked
    Given "Fix login" is ticked during a dashboard session
    When the session is reset
    Then the log has "Dashboard" as aborted, ending with "Fix login" and its time
