Feature: A calm backlog page
  As a person with a long backlog
  I want short, clean rows and one line of filters
  So that I find things fast

  Scenario: Counts in the header
    Given 2 open tasks and 5 open steps in Focus
    Then the header reads "Backlog (2 Tasks · 5 Steps)"

  Scenario: Add something new from the button
    When "+ New Task / Step" is used with the name "Call bank" and category "Admin"
    Then "Call bank" is in the backlog

  Scenario: Add a new task with its steps
    When "+ New Task / Step" is used with the name "Host dinner" and the steps "Buy", "Cook"
    Then "Host dinner" is a task with those 2 steps

  Scenario: Filter by status
    Given one Open, one Waiting, one Blocked and one Done step
    When Status is "Blocked"
    Then only the Blocked step is shown

  Scenario: Open includes waiting and blocked
    Given one Open, one Waiting, one Blocked and one Done step
    When Status is "Open"
    Then the Open, Waiting and Blocked steps are shown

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
