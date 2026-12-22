Feature: Task map
  As a person working a bigger task
  I want to order its steps and add steps in between
  So that I always know what is next

  Background:
    Given the task "Fix the gate" with the unordered steps "Video", "Buy latch" and "Install"

  Scenario: Set the order
    When "Video" is connected to "Buy latch"
    And "Buy latch" is connected to "Install"
    Then "Video" is next
    And "Buy latch" and "Install" are locked

  Scenario: Finishing a step unlocks the following one
    Given the order "Video", "Buy latch", "Install"
    When "Video" is finished
    Then "Buy latch" is next

  Scenario: A locked step cannot be finished
    Given the order "Video", "Buy latch", "Install"
    When "Install" is finished
    Then it is refused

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

  Scenario: The last step finishes the task
    Given only "Install" is open
    When "Install" is finished
    Then "Fix the gate" is finished

  Scenario: Combine separate tasks into one
    Given the backlog has "Get quotes" and "Check society rules"
    When both are combined into "Install a door camera"
    Then "Install a door camera" has those two steps
    And they are no longer separate tasks

  Scenario: Combining needs at least two tasks
    When one task is combined
    Then it is refused
