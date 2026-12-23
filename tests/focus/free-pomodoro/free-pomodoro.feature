Feature: Free Pomodoro
  As a person doing work that is not in the app
  I want to time it anyway
  So that my focus log is complete

  Scenario: Time something by name and category
    When a focus session "Help a neighbour" in category "Home" runs to the end
    Then the log has "Help a neighbour" under "Home" as completed

  Scenario: The category is optional
    When a focus session "Read an article" runs to the end
    Then the log has "Read an article" under "Uncategorized"

  Scenario Outline: Search the steps on offer
    Given "Draft" in the task "Blog" and "Gym bag" are on the dashboard
    When <typed> is typed in the box under the timer
    Then only <step> is listed, and clicking it attaches it to the timer

    Examples:
      | typed  | step      |
      | "dra"  | "Draft"   |
      | "blog" | "Draft"   |
      | "GYM"  | "Gym bag" |

  Scenario: Nothing matches
    When "laundry" is typed and no step has it in its name or task
    Then no step is listed
    And "Use" still times "laundry" as other work

  Scenario: A name is required
    Given no step is attached and the name is empty
    When start is pressed
    Then the timer does not start
