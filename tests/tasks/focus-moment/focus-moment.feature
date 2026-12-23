Feature: Focus moment
  As a person who has agents working on several tasks at once
  I want to see only the card I am working on in each task
  So that nothing else on the board pulls me away

  Background:
    Given the task "Job Hunt" is in progress with the ordered steps "Write CV", "Send CV", "Follow up", "Interview prep", "Offer"
    And "Write CV" is done and "Send CV" is waiting on an agent
    And the task "Trip" is in progress with the ordered steps "Book train", "Book hotel"

  Scenario: It never starts by itself
    Then nothing on the board is blurred

  Scenario: Starting with nothing ticked covers every task
    When Focus moment is started with no task ticked
    Then in "Job Hunt" the cards "Send CV" and "Follow up" are clear
    And "Interview prep" is slightly blurred
    And "Write CV" and "Offer" are blurred
    And in "Trip" "Book train" is clear and "Book hotel" is slightly blurred

  Scenario: Only the ticked tasks are covered
    When Focus moment is started with "Job Hunt" ticked
    Then "Trip" is blurred as a whole

  Scenario: Tick a task on its card
    Given "Job Hunt" is ticked on its card
    When "Focus moment" is pressed
    Then Focus moment starts at once on "Job Hunt" only

  Scenario: Ticks stay until they are removed
    Given "Job Hunt" is ticked
    When Focus moment is ended and the app is opened again
    Then "Job Hunt" is still ticked
    When it is unticked
    Then no task is ticked, also after opening the app again

  Scenario: Clear the selection
    Given "Job Hunt" and "Trip" are ticked
    When "Clear selection" is pressed
    Then no task is ticked
    And the button is gone

  Scenario: A ticked task that left the board
    Given only "Trip" is ticked and it is put back in the backlog
    When "Focus moment" is pressed
    Then every task on the board is covered

  Scenario: Filter shows only the ticked tasks
    Given "Trip" is ticked and "Filter" is picked
    When "Focus moment" is pressed
    Then "Trip" and Quick wins are on the board, and "Job Hunt" is not
    And nothing is blurred
    And "Pick up a task" is not shown

  Scenario: Filter with nothing ticked
    Given no task is ticked and "Filter" is picked
    When "Focus moment" is pressed
    Then every task is shown

  Scenario: Flip between Blur and Filter while it is on
    Given Focus moment is on with "Trip" ticked and "Blur" picked
    When "Filter" is picked
    Then "Job Hunt" goes, instead of being blurred
    When it is ended
    Then every task is back

  Scenario: The pick is remembered
    Given "Filter" was picked
    When the app is opened again
    Then "Filter" is still picked

  Scenario: Done moves the clear card on
    Given Focus moment is on
    When "Follow up" is marked done
    Then "Interview prep" is clear and "Offer" is slightly blurred

  Scenario: Waiting keeps a card clear and brings up the next one
    Given Focus moment is on
    When "Follow up" is marked waiting
    Then "Send CV", "Follow up" and "Interview prep" are clear

  Scenario: A task with no order has one card to do now
    Given the task "Health cover" is in progress with the steps "Compare plans", "Call agent", "Pay" in no order
    When Focus moment is started with no task ticked
    Then "Compare plans" is clear, "Call agent" is slightly blurred and "Pay" is blurred

  Scenario: It stays on until it is ended
    Given Focus moment is on with "Job Hunt" ticked
    When the app is opened again
    Then Focus moment is still on with "Job Hunt" ticked
    When it is ended
    Then nothing on the board is blurred, also after opening the app again
