Feature: Change the timer length from the top bar
  As a person timing my work
  I want to set how long the timer runs where I see it
  So that a session fits the work

  Scenario: Pick a new work length
    Given the clock shows "25:00"
    When the clock is clicked and "45" is picked
    Then the clock shows "45:00"
    And Settings has 45 for Work
    And the session after the next break is 45 minutes too

  Scenario: Type any length
    When "52" is typed in the box under the clock and Enter is pressed
    Then the clock shows "52:00"

  Scenario: Change the break while a break is on the clock
    Given a focus session has ended and the clock shows "05:00"
    When "10" is picked
    Then the clock shows "10:00"
    And the work length is unchanged

  Scenario: Not while a session is running or paused
    Given a session has been started
    Then the clock cannot be clicked to change its length

  Scenario Outline: A length from 1 to 90 minutes
    When <minutes> is set
    Then it is refused and the clock still shows "25:00"

    Examples:
      | minutes |
      | 0       |
      | 91      |

  Scenario: Saving Settings keeps a length set from the top bar
    Given the Settings page is open with an unsaved change to the break length
    When the work length is set to 45 from the top bar
    And Settings is saved
    Then Work is 45 and the break is the one typed in Settings
