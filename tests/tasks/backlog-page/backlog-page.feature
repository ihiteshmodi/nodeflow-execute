Feature: A calm backlog page
  As a person with a long backlog
  I want short, clean rows and one line of filters
  So that I find things fast

  Scenario: Counts in the header
    Given 2 open tasks and 5 open steps in Focus
    Then the header reads "Backlog (2 Tasks · 5 Steps)"

  Scenario: Add something new from the button
    When "+ New Task / Step" is used with "Step" picked, the name "Call bank" and category "Admin"
    Then "Call bank" is in the backlog

  Scenario: Add a new task with its steps
    When "+ New Task / Step" is used with "Task" picked, the name "Host dinner" and the steps "Buy", "Cook"
    Then "Host dinner" is a task with those 2 steps

  Scenario: The list starts with everything not done
    Given one Open, one Waiting, one Blocked and one Done step
    Then Open, Waiting and Blocked are ticked in the status menu
    And the Open, Waiting and Blocked steps are shown

  Scenario: Open means only open
    Given one Open, one Waiting, one Blocked and one Done step
    When only Open is ticked
    Then only the Open step is shown

  Scenario: Tick several statuses
    Given one Open, one Waiting, one Blocked and one Done step
    When Blocked and Done are ticked
    Then the Blocked and Done steps are shown

  Scenario: Clear the status filter
    Given only Blocked is ticked
    When "Clear" is used in the status menu
    Then nothing is ticked, the button reads "Status: All"
    And the Open, Waiting, Blocked, Done and Won't do steps are shown

  Scenario: A finished task inside a listed task is not listed twice
    Given a finished task inside an open task
    When every status is shown
    Then the Tasks view lists only the outer task

  Scenario: Clear all filters
    Given a search, a category, "In a task" and only Blocked are set
    When "Clear all" is used
    Then the search, category, "Show" and status filters are empty
    And Focus or Extra Time and the sort order stay as they were

  Scenario: A single step is not a task
    Given "Update CV" is on the dashboard and "Trip" has 2 steps
    Then the Tasks view lists only "Trip"
    And the header counts 1 task
    And the Steps view lists "Update CV"

  Scenario: Only the steps on the dashboard
    Given "Update CV" and the task "Trip" are on the dashboard, and "Call bank" is not
    When "On Dashboard" is pressed in the Steps view
    Then "Update CV" and every step of "Trip" are shown
    And "Call bank" is not

  Scenario: Only the tasks on the dashboard
    Given the task "Trip" is on the dashboard and the task "Party" is not
    When "On Dashboard" is pressed in the Tasks view
    Then only "Trip" is listed

  Scenario: A smaller task switched on by itself
    Given "Packing" is on the dashboard and sits inside "Trip", which is not
    When "On Dashboard" is pressed in the Tasks view
    Then "Packing" is listed

  Scenario: Search the steps that already exist
    Given the step "Buy latch" and the task "Trip" holding "Buy tickets"
    When "buy" is typed in the step box of "+ New Task / Step"
    Then "Buy latch" and "Buy tickets" are offered
    And "Buy tickets" is marked as already in "Trip"

  Scenario: Use an existing step in a new task
    Given the task "Trip" holds "Save reels" and "Book"
    When the task "Spiti" is added with the new step "Pack" and the existing step "Save reels"
    Then "Spiti" holds "Pack" then "Save reels"
    And "Trip" holds only "Book"

  Scenario: Typing the exact name of a step picks that step
    Given the step "Buy latch"
    When "buy latch" is typed and Enter is pressed
    Then the existing "Buy latch" is chosen, not a second one

  Scenario: Sort by time
    Given steps taking 30 min, 5 min and no time
    When Sort is "Time"
    Then they show as 5 min, 30 min, no time

  Scenario: Change status from the row
    Given "Pay rent" is in the backlog
    When its row status is set to Done
    Then it leaves the open list

  Scenario: A task's status comes from its steps
    Given "Trip" has one Blocked step
    Then its row in the Tasks view shows Blocked

  Scenario: One switch on a row
    Given "Update CV" is in the backlog
    When "On Dashboard" is switched on for its row
    Then the dashboard shows it

  Scenario: Select several rows
    Given two loose steps are selected
    Then a bar offers times for them and "Make a task"

  Scenario: Rare actions are in the menu
    When the ••• menu of "Pay rent" is used to move it to Extra Time
    Then it is listed under Extra Time

  Scenario: Fold a category
    When the "Home Maintenance" header is clicked
    Then its rows are hidden
    When it is clicked again
    Then they are shown

  Scenario: Clicking a row opens the window
    When the empty part of the "Pay rent" row is clicked
    Then the window shows "Pay rent"
