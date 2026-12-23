Feature: Steps and tasks
  As a person with many small actions
  I want to build a task from steps in my backlog
  So that related actions are worked through together

  Background:
    Given the backlog has the steps "Watch repair video", "Buy latch" and "Install latch"

  Scenario: Every step stays listed in the backlog
    Given the task "Fix the gate" is made from "Buy latch"
    Then the Steps section lists all three steps
    And "Buy latch" is labelled "Fix the gate"

  Scenario: Create a task from several steps
    When "Watch repair video" and "Buy latch" are made into the task "Fix the gate"
    Then the Tasks section shows "Fix the gate" with 2 steps

  Scenario: Create a task from one step
    When "Buy latch" is made into the task "Gate latch"
    Then "Gate latch" has 1 step

  Scenario: Making a task out of steps needs at least one
    When a task "Fix the gate" is made from no steps
    Then it is refused

  Scenario: A step belongs to one task only
    Given the task "Fix the gate" is made from "Buy latch"
    When "Buy latch" is made into the task "Shopping"
    Then it is refused

  Scenario: Add a backlog step as the next step
    Given the dashboard shows "Fix the gate" with the step "Buy latch"
    When "Install latch" is chosen from the backlog as the next step
    Then "Install latch" comes after "Buy latch"

  Scenario: Type a new next step
    Given the dashboard shows "Fix the gate"
    When "Measure the gap" is typed as its next step
    Then "Measure the gap" is a step of "Fix the gate"
    And it is listed in the Steps section

  Scenario: Move a step over from another task
    Given the dashboard shows "Winter outfits" and "Photo spots" with one step each
    When the step of "Photo spots" is chosen as the next step of "Winter outfits"
    And the move is confirmed
    Then "Winter outfits" has both steps
    And "Photo spots" is gone

  Scenario Outline: Find a backlog step for a task by category or task name
    Given the task "Water gear for Meghalaya" holds the step "Buy rubber socks"
    And the loose step "Book a cab" is in the category "Trips Meghalaya"
    When <word> is searched in the next step box of "Fix the gate"
    Then <offered> is offered

    Examples:
      | word          | offered                                                              |
      | "meghalaya"   | the task "Water gear for Meghalaya", "Book a cab" and "Buy rubber socks" |
      | "trips"       | "Book a cab"                                                         |
      | "water gear"  | the task "Water gear for Meghalaya" and "Buy rubber socks"           |
      | "lakshadweep" | nothing                                                              |

  Scenario: Steps with the word in their title are offered first
    Given the loose step "Book a cab" is in the category "Trips Meghalaya"
    And the task "Photo spots" holds the step "Ask about Meghalaya poses"
    When "meghalaya" is searched in the next step box of "Fix the gate"
    Then "Ask about Meghalaya poses" is offered before "Book a cab"

  Scenario: Pick up a loose step
    When "Buy latch" is picked up
    Then Quick wins lists "Buy latch"
    And it has no task box on the dashboard

  Scenario: Finish a loose step from the backlog
    When "Buy latch" is marked done in the Steps section
    Then it is listed under finished

  Scenario: Mark a step of a task done from the backlog
    Given the task "Fix the gate" is made from "Buy latch" and "Install latch"
    When "Install latch" is marked done in the Steps section
    Then it is listed under finished
    And "Buy latch" is still open

  Scenario: Filter the steps by whether they are in a task
    Given the task "Fix the gate" is made from "Buy latch"
    Then "Not in a task" lists "Watch repair video" and "Install latch"
    And "In a task" lists "Buy latch"
    And "All" lists all three

  Scenario: Show the steps of one task
    Given the task "Fix the gate" is made from "Buy latch"
    And the task "Shopping" is made from "Install latch"
    When "Shopping" is chosen under "In a task"
    Then only "Install latch" is listed

  Scenario: A picked-up step on its own is not in a task
    When "Buy latch" is picked up
    Then "Not in a task" still lists "Buy latch"

  Scenario: Delete from the backlog
    Given the task "Fix the gate" is made from "Buy latch" and "Install latch"
    When "Buy latch" is deleted in the Steps section
    Then it is gone
    And undo brings it back

  Scenario: Remove a step from a task
    Given the task "Fix the gate" is made from "Buy latch" and "Install latch"
    When "Buy latch" is removed from "Fix the gate"
    Then "Buy latch" is a loose step in the backlog

  Scenario: Rename a task
    Given the task "Water flosser" holds the step "Inspect the motor"
    When it is renamed "Fix the water flosser"
    Then its box shows "Fix the water flosser"
    And the step is still "Inspect the motor"

  Scenario: Step cards never change size
    Given "Fix the gate" has 1 step and "Update CV" has 6 steps
    When both are picked up
    Then every step card is the same square
    And each task box has four places

  Scenario: Finished work is listed in Analytics
    When 2 steps and 1 task are finished today
    Then Analytics shows 2 steps and 1 task for today and for this week

  Scenario: Existing entries are converted once
    Given a saved entry "Water flosser" with the step "Inspect the motor"
    And a saved entry "Call the bank" without steps
    When the app is opened after the change
    Then "Water flosser" is a task holding "Inspect the motor"
    And "Call the bank" is a loose step
    And no notes, links or finished marks are lost
