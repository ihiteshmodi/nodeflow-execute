Feature: A small agent runs the task board from one address
  As the owner of the app
  I want my agent to find every function in one place and use plain names
  So that even a small local model can organise my tasks

  Background:
    Given the task "Gate latch" in "Home" with the open steps "Measure gate" and "Buy latch"
    And the loose steps "Fix fence" and "Paint shed"

  Scenario: Every function is listed in one place
    When the agent asks for the function list
    Then each function has a name, one plain sentence, its inputs and an example
    And the list can be handed to a local model as its tools

  Scenario: Rename by name
    When the agent renames "Gate latch" to "Garden gate"
    Then the task is called "Garden gate"
    And the reply says 'Renamed "Gate latch" to "Garden gate"'

  Scenario: Put loose steps under a new task
    When the agent puts "Fix fence" and "Paint shed" under "Garden work"
    Then the task "Garden work" has those two steps

  Scenario: Put a loose step under an existing task
    When the agent puts "Fix fence" under "Gate latch"
    Then "Gate latch" has three steps

  Scenario: Put items under a category
    When the agent sets the category of "Fix fence" and "Paint shed" to "Garden"
    Then both are in "Garden"

  Scenario: Rename a category
    When the agent renames the category "Home" to "House"
    Then "Gate latch" is in "House"

  Scenario: A name used twice changes nothing
    Given two tasks called "Call bank"
    When the agent renames "Call bank"
    Then nothing changes
    And the reply lists both, each with its category and an id to choose by

  Scenario: A wrong name changes nothing
    When the agent finishes "Gate lach"
    Then nothing changes
    And the reply suggests "Gate latch"

  Scenario: The board rules still apply
    When the agent finishes "Gate latch"
    Then nothing changes
    And the reply says "2 steps are still open"

  Scenario: A call with several items is all or nothing
    When the agent puts "Fix fence" and "No such step" under "Garden work"
    Then nothing changes
    And the reply names "No such step"

  Scenario: The agent deletes without asking
    When the agent deletes "Paint shed"
    Then "Paint shed" is gone
    And the reply says 'Deleted "Paint shed"'

  Scenario: Delete a step of a task
    When the agent deletes "Buy latch"
    Then "Gate latch" has only "Measure gate"

  Scenario: One delete call with several items is undone together
    Given the agent deleted "Fix fence" and "Paint shed" in one call
    When undo is pressed
    Then both are back

  Scenario: Undo an agent's change
    Given the agent renamed "Gate latch" to "Garden gate"
    When undo is pressed
    Then the task is called "Gate latch"

  Scenario: One call is one change
    Given the agent put "Fix fence" and "Paint shed" under "Garden work"
    When undo is pressed
    Then "Fix fence" and "Paint shed" are loose steps again

  Scenario: The open app shows the agent's change
    Given the dashboard is open
    When the agent marks "Measure gate" done
    Then the dashboard shows it done within 5 seconds
