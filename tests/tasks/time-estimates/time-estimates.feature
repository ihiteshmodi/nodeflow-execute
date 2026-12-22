Feature: Time estimates
  As a person with a spare few minutes
  I want to know how long each step takes
  So that I can clear the quick ones

  Background:
    Given the loose steps "Call bank", "Buy latch" and "Tidy desk"
    And the task "Fix the gate" holds the step "Measure"

  Scenario: One time for several steps at once
    When "Call bank" and "Measure" are ticked and set to 5 minutes
    Then both show 5 min
    And undo clears both

  Scenario Outline: A time that makes no sense is refused
    When "Call bank" is set to <minutes> minutes
    Then it is refused

    Examples:
      | minutes |
      | 0       |
      | -5      |
      | 2.5     |

  Scenario: Quick wins lists steps with no task, quickest first
    Given "Tidy desk" takes 30 minutes and "Buy latch" takes 2
    Then under "All", Quick wins shows "Buy latch", "Tidy desk" and then "Call bank"
    And it does not show "Measure"

  Scenario: Quick wins starts with what is on the dashboard
    Given "Tidy desk" and "Call bank" are on the dashboard
    And "Tidy desk" takes 30 minutes and "Call bank" takes 5
    Then Quick wins shows "Call bank" and then "Tidy desk"
    And neither has a box of its own on the dashboard

  Scenario: All adds what is not on the dashboard, in Focus only
    Given "Call bank" is picked up, "Buy latch" is in Extra Time and "Renew pass" is due next week
    Then "On dashboard" shows only "Call bank"
    And "All" shows "Call bank" and "Tidy desk"

  Scenario: A waiting step stays in view
    Given "Call bank" is on the dashboard and waiting
    Then Quick wins shows it as waiting
    And the top bar counts 1 waiting
    And pressing "Waiting" still lists it

  Scenario: Done from Quick wins
    When "Tidy desk" is marked done
    Then Quick wins no longer shows it

  Scenario: A time stays with its step
    Given "Buy latch" takes 2 minutes
    When it joins "Fix the gate" and is later removed
    Then it still takes 2 minutes
    And the same holds after picking it up and putting it back
