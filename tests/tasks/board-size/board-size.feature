Feature: Board size
  As a person looking at the board on screens of different sizes
  I want to make the left side bigger or smaller
  So that it is comfortable to read

  Background:
    Given the size has never been changed, so it is 100%

  Scenario: Bigger and smaller in steps of 10
    When "+" is pressed
    Then the left side is shown at 110%
    When "−" is pressed twice
    Then the left side is shown at 90%

  Scenario Outline: The size stops at its limits
    When "<button>" is pressed ten times
    Then the left side is shown at <size>
    And "<button>" can no longer be pressed

    Examples:
      | button | size |
      | +      | 150% |
      | −      | 70%  |

  Scenario: The chosen size is remembered
    Given "+" was pressed twice
    When the app is opened again
    Then the left side is shown at 120%
