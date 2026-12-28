Feature: Give up a step or task as "Won't do"
  As a person working through my tasks
  I want to mark what I no longer need to do
  So that my dashboard only shows work that is still to be done

  A step is closed when it is Done or Won't do. Won't do is shown in lemon yellow.
  It is chosen in the status drop-down; the dashboard card has no button of its own for it.

  Scenario: A task leaves the dashboard when every step is done or won't do
    Given "Trip" has the steps "Pick dates", "Book train" and "Pack", on the dashboard
    When "Pick dates" is done and the other two are set to Won't do
    Then "Trip" is off the dashboard
    And it is listed under "Finished today" as done

  Scenario: A task where nothing was done
    Given "Trip" is on the dashboard
    When every step is set to Won't do
    Then "Trip" is off the dashboard
    And its status is Won't do, under "Finished today" too

  Scenario: One step given up, others still open
    Given "Pick dates" is done in "Trip"
    When "Book train" is set to Won't do
    Then "Trip" stays on the dashboard
    And its box says "1 of 3 done · 1 won't do"
    And the "Book train" card is yellow and says "won't do"

  Scenario: A given up step holds nothing back
    Given "Pack" has "Needs earlier steps done" switched on
    When "Pick dates" and "Book train" are set to Won't do
    Then "Pack" shows next

  Scenario: Give up a whole task in one go
    Given "Trip" has 3 steps and "Pick dates" is done
    When the task "Trip" is set to Won't do
    Then "Book train" and "Pack" are Won't do
    And "Pick dates" is still Done
    And "Trip" is off the dashboard

  Scenario: Give up a task that holds another task
    Given "Trip" holds the task "Visa" as one of its cards
    When the task "Trip" is set to Won't do
    Then every step of "Visa" is Won't do

  Scenario: Give up a loose step
    Given the loose step "Renew passport" is in the backlog
    When it is set to Won't do
    Then it is not listed among the open items
    And it is listed when the "Won't do" filter is ticked

  Scenario: A loose step turns out to have been done
    Given "Renew passport" is Won't do
    When it is set to Done
    Then it shows Done

  Scenario: Change your mind about a step
    Given "Book train" is Won't do
    When it is set to Open
    Then it can be worked on again

  Scenario: Reopen a task that was given up
    Given the task "Trip" was set to Won't do after "Pick dates" was done
    When it is reopened
    Then "Book train" and "Pack" are open again
    And "Pick dates" is still Done

  Scenario: A finished step turns out not to have been needed
    Given "Pick dates" is Done
    When it is set to Won't do
    Then it shows Won't do

  Scenario: Something given up cannot be waiting or blocked
    Given "Book train" is Won't do
    When it is set to Blocked
    Then it is refused until it is set to Open

  Scenario: A repeating item is only skipped this time
    Given "Water plants" repeats every day and is on the dashboard
    When it is set to Won't do
    Then it goes back to the backlog, due tomorrow, and open
    And it is not listed under "Finished today"

  Scenario: Analytics does not count it as work done
    Given one step of "Trip" is done and two are Won't do
    Then Analytics counts 1 finished step

  Scenario: The agent can give something up
    When an agent asks to mark "Buy latch" as won't do
    Then "Buy latch" is Won't do
