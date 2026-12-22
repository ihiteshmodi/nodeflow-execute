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
    Then Quick wins shows "Buy latch", "Tidy desk" and then "Call bank"
    And it does not show "Measure"

  Scenario: Quick wins keeps to what can be done now
    Given "Call bank" is picked up, "Buy latch" is in Extra Time and "Renew pass" is due next week
    Then Quick wins shows only "Tidy desk"

  Scenario: Done from Quick wins
    When "Tidy desk" is marked done
    Then Quick wins no longer shows it

  Scenario: A time stays with its step
    Given "Buy latch" takes 2 minutes
    When it joins "Fix the gate" and is later removed
    Then it still takes 2 minutes
    And the same holds after picking it up and putting it back
