Feature: Task map
  As a person working a bigger task
  I want to order its steps and add steps in between
  So that I always know what is next

  Background:
    Given the task "Fix the gate" with the unordered steps "Video", "Buy latch" and "Install"
    And each of them has "Needs earlier steps done" switched on

  Scenario: Set the order
    When "Video" is connected to "Buy latch"
    And "Buy latch" is connected to "Install"
    Then "Video" is next
    And "Buy latch" and "Install" are locked

  Scenario: Finishing a step unlocks the following one
    Given the order "Video", "Buy latch", "Install"
    When "Video" is finished
    Then "Buy latch" is next

  Scenario: A step can be marked done early
    Given the order "Video", "Buy latch", "Install"
    When "Buy latch" is finished
    Then "Buy latch" is done and stays in its place
    And "Install" now waits for "Video"

  Scenario: Any done step can be reopened
    Given "Video" and "Buy latch" are finished in order
    When "Video" is reopened
    Then "Buy latch" is still done
    And "Install" waits for "Video"

  Scenario: Add a step between two steps
    Given the order "Video", "Buy latch", "Install" with "Video" done
    When "Measure the gap" is added between "Video" and "Buy latch"
    Then "Measure the gap" is next
    And "Buy latch" is locked until "Measure the gap" is done

  Scenario: Nothing can be added before a finished step
    Given the order "Video", "Buy latch" with both done
    When "Measure" is added between them
    Then it is refused

  Scenario: No loops
    Given the order "Video", "Buy latch"
    When "Buy latch" is connected to "Video"
    Then it is refused

  Scenario: Remove a connection
    Given the order "Video", "Buy latch"
    When that connection is removed
    Then both steps are next

  Scenario: Add details to a step
    When the note "Size 40 mm" and a link are saved on "Buy latch"
    Then opening "Buy latch" shows them

  Scenario: Swap two steps that have no order
    When "Install" is dropped on "Video"
    Then the row reads "Install", "Buy latch", "Video"
    And all three are still open to work on

  Scenario: Swap two ordered steps
    Given the order "Video", "Buy latch", "Install" with "Video" done
    When "Install" is swapped with "Buy latch"
    Then "Install" is next
    And "Buy latch" is locked until "Install" is done

  Scenario: A done step does not move
    Given "Video" is finished
    When "Buy latch" is swapped with "Video"
    Then it is refused

  Scenario: Move with the arrows
    Then the right arrow of "Video" swaps it with "Buy latch"
    And "Video" has no left arrow
    And a done step has no arrows

  Scenario: Add a step between two steps that have no order
    When "Collect documents" is added in front of "Buy latch"
    Then the row reads "Video", "Collect documents", "Buy latch", "Install"
    And nothing is locked

  Scenario: Add a step in front of the first one
    When "Collect documents" is added in front of "Video"
    Then the row reads "Collect documents", "Video", "Buy latch", "Install"

  Scenario: No "+" in front of a done step
    Given "Video" is finished
    Then there is no "+" in front of "Video"

  Scenario: The last step finishes the task
    Given only "Install" is open
    When "Install" is finished
    Then "Fix the gate" is finished
