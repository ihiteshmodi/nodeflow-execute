Feature: Backlog and dashboard
  As a person with many open tasks
  I want to pick some up and work their step maps in one place
  So that I finish what I started

  Scenario: See every task by category
    Given the backlog has "Fix the gate" in "Home" and "Update CV" in "Job Hunt"
    When the backlog page is filtered to "Home"
    Then only "Fix the gate" is shown

  Scenario: Pick up a task
    Given "Update CV" is in the backlog
    When it is picked up
    Then the dashboard shows a box for "Update CV" with its step map

  Scenario: There is no limit on picked-up tasks
    Given 7 tasks are picked up and none is starred
    Then the dashboard shows all 7

  Scenario: Add a task
    When "Call the bank" is added with category "Admin"
    Then it is in the backlog

  Scenario: A task needs a name
    When a task with an empty name is added
    Then it is refused

  Scenario: Work a step from the dashboard
    Given the dashboard shows "Fix the gate" with "Video" next and "Buy latch" locked, needing the earlier step
    When "Video" is marked done on the dashboard
    Then "Video" shows done
    And "Buy latch" shows next

  Scenario: A step waits for an agent
    Given "Update CV" has the steps "Draft summary" then "Publish"
    When "Draft summary" is set to waiting with the note "Agent is writing"
    Then "Draft summary" shows waiting with that note
    When "Draft summary" is marked done
    Then "Publish" shows next

  Scenario: Add a step between two steps from the dashboard
    Given the dashboard shows "Fix the gate" with "Video" done and "Buy latch" next, needing the earlier step
    When "Measure the gap" is added between them
    Then "Measure the gap" shows next
    And "Buy latch" shows locked

  Scenario: The map shows the steps around the current one
    Given a task with the ordered steps "A" to "H" where "A", "B" and "C" are done
    Then its box shows only "C", "D", "E" and "F"
    And "D" is the current step

  Scenario: The map moves along as steps are finished
    Given the box shows "C" to "F" with "D" current
    When "D" is marked done
    Then the box shows only "D", "E", "F" and "G"

  Scenario: Look ahead and back with the arrows
    Given the box shows "C" to "F"
    When the right arrow is pressed
    Then the box shows "E" to "H"
    When "back to current" is pressed
    Then the box shows "C" to "F"
    When the left arrow is pressed
    Then the box shows "A" to "D"

  Scenario: A task with nothing done yet starts at the current step
    Given a task with the ordered steps "A" to "H" and none done
    Then its box shows only "A" to "D"

  Scenario: Side-by-side steps share one place
    Given "A" is done and "B" and "C" both come after "A"
    Then "B" and "C" are stacked in the same place

  Scenario: Steps with no order are shown in a row
    Given a task with the steps "A" to "H" in no order
    Then its box shows "A" to "D" side by side with no lines between them
    And the arrows show the rest

  Scenario: A one-step task
    Given "Call the bank" is picked up
    When its step is finished
    Then it leaves the dashboard
    And it is listed under finished today

  Scenario: A task with open steps cannot be finished
    Given "Fix the gate" is picked up with 1 step still open
    When it is finished
    Then it is refused with "1 step is still open"

  Scenario: Put a task back
    Given "Update CV" is picked up
    When it is put back
    Then it is in the backlog and not on the dashboard

  Scenario: Star a top priority
    Given "Update CV" is picked up
    When it is starred
    Then its box is shown first

  Scenario: Star and unstar from the Reorder list
    Given "Gym bag", "Call the bank" and "Update CV" are picked up and "Reorder" is open
    When the ★ beside "Update CV" is pressed
    Then "Update CV" is starred and listed first
    When it is pressed again
    Then "Update CV" is no longer starred

  Scenario: Put the boxes in your own order
    Given "Gym bag", "Call the bank" and "Update CV" are picked up
    When "Update CV" is moved above "Gym bag"
    Then the dashboard shows "Update CV", "Call the bank" and "Gym bag"
    And undo puts them back

  Scenario: A newly picked task joins at the end
    Given the boxes were put in your own order
    When another task is picked up
    Then it is shown last

  Scenario: Starred boxes stay above the others
    Given "Update CV" is starred
    When "Gym bag" is moved above it
    Then it is refused
    And "Update CV" is still shown first

  Scenario: Starred boxes can be ordered among themselves
    Given "Gym bag" and "Update CV" are starred
    When "Gym bag" is moved above "Update CV"
    Then "Gym bag" is shown first, then "Update CV"

  Scenario: No more than three stars
    Given three tasks are starred
    When a fourth is starred
    Then it is refused
