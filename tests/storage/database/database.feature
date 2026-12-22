Feature: Data lives in a built-in database
  As the owner of the app
  I want my data kept in a database that starts with the app
  So that there is nothing extra to run and only what changed is written

  Scenario: One command starts everything
    Given the app is installed
    When "npm run dev" is run
    Then the screens, the server and the database are ready
    And nothing else has to be installed or started

  Scenario: Current data moves over once
    Given "data/state.json" holds tasks, routines and settings
    And the database is empty
    When the app is first used
    Then every task, routine and setting is there, in the same order
    And "data/state.json" is left untouched as a backup

  Scenario: The old file is not read again
    Given the data has moved to the database
    And "Buy latch" was renamed to "Buy gate latch"
    When the app restarts
    Then the task is still "Buy gate latch"

  Scenario: Only what changed is written
    Given 166 tasks
    When one step is marked done
    Then the other 165 tasks are not rewritten

  Scenario: A damaged old file stops the move
    Given the database is empty
    And "data/state.json" is not valid JSON
    When the app is first used
    Then an error is shown
    And nothing is written to the database

  Scenario: Importing notes while the app is running
    Given the app is running
    When a notes folder is imported
    Then the new tasks appear
    And no change made in the app is lost
