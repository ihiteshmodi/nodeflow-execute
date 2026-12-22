Feature: Routines
  As a person with daily habits
  I want to change my routines and their schedules
  So that today's list matches what I mean to do

  Background:
    Given the routine "Kojic" runs "Apply Kojic on body" and then "Apply moisturizer on body"

  Scenario: Swap two routine steps
    When the moisturizer is moved above the Kojic while editing
    Then the moisturizer comes first
    And the Kojic is locked until the moisturizer is ticked

  Scenario: A step needs a name
    When a step name is emptied and saved
    Then it is refused

  Scenario: Delete a routine
    When "Kojic" is deleted
    Then it is no longer listed
    And undo brings it back

  Scenario: A routine item can be ticked before the one it follows
    When the moisturizer is ticked first
    Then it is done
    And the Kojic is still open

  Scenario Outline: Every N days
    Given "Code" is set to every 3 days on 22 Dec
    Then on <day> it is <due>

    Examples:
      | day    | due     |
      | 22 Dec | due     |
      | 23 Dec | not due |
      | 25 Dec | due     |
      | 28 Dec | due     |

  Scenario Outline: A schedule that never comes due is refused
    When "Kojic" is set to <schedule>
    Then it is refused

    Examples:
      | schedule                 |
      | picked days with no day  |
      | every 0 days             |
      | every 1.5 days           |

  Scenario: An optional routine is a reminder, not a duty
    Given the optional daily routine "Code practice"
    Then it is shown today, marked optional
    And Analytics does not count the days it was skipped

  Scenario: Routines are listed in the order you set
    Given the routines "Kojic", "Water" and "Anki"
    When "Anki" is moved up twice
    Then today lists "Anki", "Kojic" and "Water"

  Scenario: Drop one routine on another to swap them
    Given the routines "Kojic", "Water" and "Anki"
    When "Anki" is dropped on "Kojic"
    Then today lists "Anki", "Water" and "Kojic"
    And undo puts them back
