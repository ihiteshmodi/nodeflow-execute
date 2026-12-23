Feature: Pick a category from all of them
  As a person filing a task
  I want to see every category and add a new one
  So that I never have to remember or retype a name

  The same dropdown is in the task window and in "+ New Task / Step".

  Background:
    Given the categories "Admin", "Home Maintenance" and "Trips"

  Scenario: Every category is listed
    Given a task in "Trips"
    When its category is clicked
    Then all three are listed, whatever the task is in now

  Scenario Outline: Typing narrows the list and offers what is new
    When <typed> is typed in the dropdown
    Then <listed> is listed
    And <offer> is offered

    Examples:
      | typed    | listed             | offer          |
      | "ma"     | "Home Maintenance" | Add "ma"       |
      | "admin"  | "Admin"            | nothing to add |
      | "Garden" | nothing            | Add "Garden"   |

  Scenario: Enter takes the first choice
    When "trips" is typed and Enter is pressed
    Then the task is in "Trips", with no second spelling of it
