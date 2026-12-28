Feature: Search the dashboard
  Find tasks on the board by typing, and tick them for Focus moment from the results.

  Background:
    Given "Office work reports" and "Meghalaya trip" are on the dashboard
    And "Meghalaya trip" has the step "Book hotel" and the category "Travel"
    And the quick win "Buy milk" is on the dashboard
    And "Sell bike" is only in the backlog

  Scenario: Nothing typed lists all that is on the board
    When the board is searched for ""
    Then the tasks "Office work reports" and "Meghalaya trip" and the quick win "Buy milk" are listed
    And "Sell bike" is not listed

  Scenario Outline: Typing narrows the list
    When the board is searched for "<words>"
    Then only "<found>" is listed

    Examples:
      | words  | found               |
      | office | Office work reports |
      | MEGHA  | Meghalaya trip      |
      | travel | Meghalaya trip      |
      | hotel  | Meghalaya trip      |
      | milk   | Buy milk            |

  Scenario: Name matches come first
    Given the task "Travel insurance" is on the dashboard
    When the board is searched for "travel"
    Then "Travel insurance" is listed before "Meghalaya trip"

  Scenario: A match on a step says which step
    When the board is searched for "hotel"
    Then "Meghalaya trip" is listed with the step "Book hotel"

  Scenario: A step of a task inside a task finds the outer task
    Given the task "Packing" with the step "Raincoat" is inside "Meghalaya trip"
    When the board is searched for "raincoat"
    Then "Meghalaya trip" is listed with the step "Raincoat"

  Scenario: Nothing found
    When the board is searched for "zzz"
    Then nothing is listed

  Scenario: Ticks stay across searches
    Given "Office work reports" was ticked in the results
    When the board is searched for "meghalaya" and "Meghalaya trip" is ticked
    Then Focus moment covers both tasks
