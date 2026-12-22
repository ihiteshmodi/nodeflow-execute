Feature: Tasks inside tasks
  As a person whose bigger goals are made of smaller projects
  I want a task to sit inside another task as one of its cards
  So that I see the whole goal without losing each project's own steps

  Background:
    Given the task "Job hunt" holds the step "Job portals"
    And the task "Interview gaps" holds the steps "MCP server" and "Evals"
    And "Interview gaps" is put inside "Job hunt"

  Scenario: The inner task is one card with its own progress
    Then "Job hunt" has the cards "Job portals" and "Interview gaps"
    And the "Interview gaps" card shows 0 of 2
    And opening it shows "MCP server" and "Evals"

  Scenario: The card is done when its last step is done
    When "MCP server" and "Evals" are finished
    Then the "Interview gaps" card is done

  Scenario: Done on the card ticks everything inside
    When Done is pressed on the "Interview gaps" card
    Then "MCP server" and "Evals" are done
    And undo brings them back

  Scenario: Finishing the last card finishes the outer task
    When "Job portals" and the "Interview gaps" card are finished
    Then "Job hunt" is finished

  Scenario: Reopening an inner step reopens the card and the outer task
    Given "Job hunt" is finished
    When "Evals" is reopened
    Then the "Interview gaps" card is open
    And "Job hunt" is not finished

  Scenario Outline: Only one level
    When <move> is tried
    Then it is refused

    Examples:
      | move                                   |
      | putting a task inside itself           |
      | putting a task inside an inner task    |
      | putting a task that holds a task inside |
      | putting a task inside a second task    |

  Scenario: Take a task back out
    When the "Interview gaps" card is removed from "Job hunt"
    Then "Interview gaps" stands on its own with both steps

  Scenario: Deleting the inner task removes its card
    When "Interview gaps" is deleted
    Then "Job hunt" has only "Job portals"

  Scenario: An inner task can be picked up on its own
    When "Interview gaps" is picked up
    Then the dashboard shows it under "Job hunt"
    And it is still a card of "Job hunt"

  Scenario: Working inside a picked-up outer task
    Given "Job hunt" is picked up
    Then "MCP server" can be set to waiting
    And a focus session can be started on "MCP server"

  Scenario: The backlog shows where each step sits
    Then the Steps section lists "MCP server" under "Job hunt › Interview gaps"
    And it does not list "Interview gaps" as a step
    And the Tasks section shows "Interview gaps" inside "Job hunt"

  Scenario: The "+" box offers tasks
    Given the task "Courses" holds the steps "One" and "Two"
    When "Job hunt" searches its "+" box for "cour"
    Then "Courses" is offered as a task with 2 steps
