Feature: Undo
  As a person who sometimes clicks the wrong thing
  I want to take back my last change
  So that nothing is marked finished by mistake

  Scenario: Undo a step marked done
    Given "Buy latch" is next
    When it is marked done
    And undo is pressed
    Then "Buy latch" is next again

  Scenario: Undo a finished task
    Given the starred task "Gate latch" has one open step
    When that step is marked done
    And undo is pressed
    Then "Gate latch" is back on the dashboard with its star

  Scenario: Undo moving a step between tasks
    Given a step was moved from "Photo spots" to "Winter outfits"
    When undo is pressed
    Then both tasks are as they were before

  Scenario: Only the last change can be undone
    Given "Video" and then "Buy latch" are marked done
    When undo is pressed
    Then "Buy latch" is open
    And "Video" is still done
    And no further undo is offered

  Scenario: Undo a rename or a new item
    Given "Fix the gate" was renamed to "Gate"
    When undo is pressed
    Then it is called "Fix the gate" again

  Scenario: Nothing to undo
    Given nothing has been changed
    Then no undo is offered
